import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import mongoose from 'mongoose';

import {
  INITIAL_VIRTUAL_CAPITAL_MINOR,
  calculateSimulatedCharges,
  computeSlippedExecutionMinor,
  fromMinorUnits,
  toMinorUnits,
} from '@/lib/paper-trading/charges';
import {
  computeGrossAmountMinor,
  computeRealizedPnlMinor,
  computeUnrealizedPnlMinor,
  computeWeightedAvgBuyMinor,
  evaluateOrderExecution,
  validateOrderInputs,
} from '@/lib/paper-trading/engine';
import { connectToDatabase } from '@/database/mongoose';
import {
  PaperTradingAccount,
  PaperTradingOrder,
  PaperTradingPosition,
  PaperTradingResetLog,
  PaperTradingTransaction,
  PortfolioSnapshot,
} from '@/database/models/paper-trading.model';
import {
  cancelPaperOrderForUser,
  createPaperTradingAccountForUser,
  getPaperTradingAnalyticsData,
  getPaperTradingDashboardData,
  getPaperTradingOrdersList,
  getPaperTradingTransactionsList,
  placePaperOrderForUser,
  processPendingPaperOrders,
  resetPaperTradingAccountForUser,
} from '@/lib/paper-trading/service';

const RUN_ID = Date.now().toString(36);
const USER_A = `pt-test-user-a-${RUN_ID}`;
const USER_B = `pt-test-user-b-${RUN_ID}`;

describe('Paper Trading Pure Financial Engine & Charges (Indian NSE/BSE Unit Tests)', () => {
  test('1. Initial virtual capital & minor-unit conversions (₹50,000)', () => {
    assert.equal(INITIAL_VIRTUAL_CAPITAL_MINOR, 5_000_000);
    assert.equal(fromMinorUnits(INITIAL_VIRTUAL_CAPITAL_MINOR), 50_000);
    assert.equal(toMinorUnits(1234.56), 123_456);
    assert.equal(fromMinorUnits(123_456), 1234.56);
  });

  test('2. Order validation rejects invalid symbols, zero/negative/oversized quantities, and bad decimals', () => {
    assert.equal(validateOrderInputs({ symbol: '', side: 'BUY', orderType: 'MARKET', quantity: 1 }).ok, false);
    assert.equal(validateOrderInputs({ symbol: 'RELIANCE.NS', side: 'BUY', orderType: 'MARKET', quantity: 0 }).ok, false);
    assert.equal(validateOrderInputs({ symbol: 'RELIANCE.NS', side: 'BUY', orderType: 'MARKET', quantity: -5 }).ok, false);
    assert.equal(validateOrderInputs({ symbol: 'RELIANCE.NS', side: 'BUY', orderType: 'MARKET', quantity: 1_000_001 }).ok, false);
    assert.equal(validateOrderInputs({ symbol: 'RELIANCE.NS', side: 'BUY', orderType: 'MARKET', quantity: 1.12345 }).ok, false);
    assert.equal(validateOrderInputs({ symbol: 'RELIANCE.NS', side: 'BUY', orderType: 'LIMIT', quantity: 2 }).ok, false);
    assert.equal(
      validateOrderInputs({ symbol: 'RELIANCE.NS', side: 'BUY', orderType: 'LIMIT', quantity: 2, limitPrice: 1200.5 }).ok,
      true
    );
  });

  test('3. Simulated Indian equity trading charges (NSE/BSE brokerage cap, STT, Stamp Duty, SEBI, GST)', () => {
    const inBuy = calculateSimulatedCharges({
      market: 'IN',
      exchange: 'NSE',
      side: 'BUY',
      quantity: 100,
      grossAmountMinor: toMinorUnits(100_000),
    });
    assert.equal(inBuy.isSimulated, true);
    assert.equal(inBuy.brokerageMinor, 2000); // capped at ₹20
    assert.equal(inBuy.sttMinor, 10_000); // 10 bps
    assert.equal(inBuy.stampDutyMinor, 1500); // 1.5 bps on BUY
    assert.equal(inBuy.regulatoryMinor, 0);
    assert.ok(inBuy.totalMinor > inBuy.brokerageMinor + inBuy.sttMinor);

    const bseSell = calculateSimulatedCharges({
      market: 'IN',
      exchange: 'BSE',
      side: 'SELL',
      quantity: 100,
      grossAmountMinor: toMinorUnits(100_000),
    });
    assert.equal(bseSell.stampDutyMinor, 0); // stamp duty on BUY only
    assert.ok(bseSell.exchangeMinor > 0);
  });

  test('4. Position weighted average, Unrealized P&L, Realized P&L, and Slippage math', () => {
    const buyExec = computeSlippedExecutionMinor(100_000, 'BUY', 5); // +0.05% = 100,050 paise
    const sellExec = computeSlippedExecutionMinor(100_000, 'SELL', 5); // -0.05% = 99,950 paise
    assert.equal(buyExec, 100_050);
    assert.equal(sellExec, 99_950);

    const avg = computeWeightedAvgBuyMinor(10, 10_000, 10, 12_000);
    assert.equal(avg, 11_000);

    assert.equal(computeUnrealizedPnlMinor(12_500, avg, 20), 30_000);
    assert.equal(computeRealizedPnlMinor(13_000, avg, 5, 2_500), 7_500);
    assert.equal(computeGrossAmountMinor(13_000, 5), 65_000);
  });

  test('5. Order execution engine (Strict Market Hours, Limit BUY/SELL, Stop-Loss BUY/SELL)', () => {
    const closedRes = evaluateOrderExecution({
      orderType: 'MARKET',
      side: 'BUY',
      ltpMinor: 100_000,
      isMarketOpen: false,
      strictMarketHours: true,
    });
    assert.equal(closedRes.shouldExecute, false);

    assert.equal(
      evaluateOrderExecution({
        orderType: 'LIMIT',
        side: 'BUY',
        ltpMinor: 105_000,
        limitPriceMinor: 100_000,
        isMarketOpen: true,
        strictMarketHours: true,
      }).shouldExecute,
      false
    );
    const limitBuyHit = evaluateOrderExecution({
      orderType: 'LIMIT',
      side: 'BUY',
      ltpMinor: 99_500,
      limitPriceMinor: 100_000,
      isMarketOpen: true,
      strictMarketHours: true,
    });
    assert.equal(limitBuyHit.shouldExecute, true);
    assert.equal(limitBuyHit.executionPriceMinor, 99_500);

    assert.equal(
      evaluateOrderExecution({
        orderType: 'LIMIT',
        side: 'SELL',
        ltpMinor: 105_000,
        limitPriceMinor: 110_000,
        isMarketOpen: true,
        strictMarketHours: false,
      }).shouldExecute,
      false
    );
    assert.equal(
      evaluateOrderExecution({
        orderType: 'LIMIT',
        side: 'SELL',
        ltpMinor: 112_000,
        limitPriceMinor: 110_000,
        isMarketOpen: false,
        strictMarketHours: false,
      }).shouldExecute,
      true
    );

    assert.equal(
      evaluateOrderExecution({
        orderType: 'STOP_LOSS',
        side: 'SELL',
        ltpMinor: 96_000,
        stopPriceMinor: 95_000,
        isMarketOpen: true,
        strictMarketHours: true,
      }).shouldExecute,
      false
    );
    assert.equal(
      evaluateOrderExecution({
        orderType: 'STOP_LOSS',
        side: 'SELL',
        ltpMinor: 94_500,
        stopPriceMinor: 95_000,
        isMarketOpen: true,
        strictMarketHours: true,
      }).shouldExecute,
      true
    );
  });
});

describe('Paper Trading Indian Market Database & Live Quote Integration Suite', () => {
  before(async () => {
    await connectToDatabase();
    await PaperTradingOrder.syncIndexes();
  });

  after(async () => {
    try {
      await Promise.all([
        PaperTradingAccount.deleteMany({ userId: { $in: [USER_A, USER_B] } }),
        PaperTradingOrder.deleteMany({ userId: { $in: [USER_A, USER_B] } }),
        PaperTradingPosition.deleteMany({ userId: { $in: [USER_A, USER_B] } }),
        PaperTradingTransaction.deleteMany({ userId: { $in: [USER_A, USER_B] } }),
        PortfolioSnapshot.deleteMany({ userId: { $in: [USER_A, USER_B] } }),
        PaperTradingResetLog.deleteMany({ userId: { $in: [USER_A, USER_B] } }),
      ]);
    } finally {
      await mongoose.disconnect();
    }
  });

  test('6. Account creation, ₹50,000 INR capital, and duplicate account prevention', async () => {
    const resA = await createPaperTradingAccountForUser({
      userId: USER_A,
      displayName: 'Test Trader Alpha',
      strictMarketHours: false,
    });
    assert.equal(resA.success, true);
    assert.equal(resA.account?.preferredMarket, 'IN');

    const dup = await createPaperTradingAccountForUser({
      userId: USER_A,
      displayName: 'Test Trader Alpha',
    });
    assert.equal(dup.success, false);

    const resB = await createPaperTradingAccountForUser({
      userId: USER_B,
      displayName: 'Test Trader Beta',
      strictMarketHours: false,
    });
    assert.equal(resB.success, true);

    const dashA = await getPaperTradingDashboardData(USER_A);
    assert.equal(dashA.hasAccount, true);
    assert.equal(dashA.summary.initialCapital, 50_000);
    assert.equal(dashA.summary.availableCash, 50_000);
    assert.equal(dashA.summary.currency, 'INR');
  });

  test('7. Indian BUY orders (RELIANCE.NS & TCS.NS), US rejection, idempotency dedup, & insufficient funds', async () => {
    // Reject explicit US exchange symbol
    const usRejected = await placePaperOrderForUser(USER_A, {
      symbol: 'NASDAQ:AAPL',
      side: 'BUY',
      orderType: 'MARKET',
      quantity: 1,
    });
    assert.equal(usRejected.success, false);

    // Reject insufficient virtual balance
    const tooBig = await placePaperOrderForUser(USER_A, {
      symbol: 'RELIANCE.NS',
      side: 'BUY',
      orderType: 'MARKET',
      quantity: 100_000,
      idempotencyKey: `idem-big-${RUN_ID}`,
    });
    assert.equal(tooBig.success, false);
    assert.match(tooBig.error || '', /Insufficient/i);

    // Valid BUY #1 (2 shares RELIANCE.NS) with idempotency key
    const idemKey = `idem-in-buy1-${RUN_ID}`;
    const buy1 = await placePaperOrderForUser(USER_A, {
      symbol: 'RELIANCE.NS',
      side: 'BUY',
      orderType: 'MARKET',
      quantity: 2,
      idempotencyKey: idemKey,
    });
    assert.equal(buy1.success, true, `Expected RELIANCE.NS BUY to succeed: ${buy1.error}`);
    assert.equal(buy1.order?.currency, 'INR');
    assert.equal(buy1.order?.market, 'IN');
    assert.equal(buy1.order?.status, 'EXECUTED');

    // Duplicate retry returns same order and does NOT debit twice
    const buy1Dup = await placePaperOrderForUser(USER_A, {
      symbol: 'RELIANCE.NS',
      side: 'BUY',
      orderType: 'MARKET',
      quantity: 2,
      idempotencyKey: idemKey,
    });
    assert.equal(buy1Dup.success, true);
    assert.equal(buy1Dup.duplicate, true);
    assert.equal(buy1Dup.order?.id, buy1.order?.id);

    // Valid BUY #2 (2 more RELIANCE.NS) + TCS.NS BUY (multi-stock INR portfolio)
    const buy2 = await placePaperOrderForUser(USER_A, {
      symbol: 'RELIANCE.NS',
      side: 'BUY',
      orderType: 'MARKET',
      quantity: 2,
      idempotencyKey: `idem-in-buy2-${RUN_ID}`,
    });
    assert.equal(buy2.success, true);

    const buyTcs = await placePaperOrderForUser(USER_A, {
      symbol: 'TCS.NS',
      side: 'BUY',
      orderType: 'MARKET',
      quantity: 3,
      idempotencyKey: `idem-in-tcs-${RUN_ID}`,
    });
    assert.equal(buyTcs.success, true, `Expected TCS.NS BUY to succeed: ${buyTcs.error}`);

    const tcsSellPartial = await placePaperOrderForUser(USER_A, {
      symbol: 'TCS.NS',
      side: 'SELL',
      orderType: 'MARKET',
      quantity: 1,
      idempotencyKey: `idem-in-tcs-sell-${RUN_ID}`,
    });
    assert.equal(tcsSellPartial.success, true);

    const dashAfterBuys = await getPaperTradingDashboardData(USER_A);
    assert.equal(dashAfterBuys.summary.openPositionsCount, 2);
    const relPos = dashAfterBuys.positions.find((p) => p.symbol === 'RELIANCE.NS');
    const tcsPos = dashAfterBuys.positions.find((p) => p.symbol === 'TCS.NS');
    assert.equal(relPos?.quantity, 4);
    assert.equal(tcsPos?.quantity, 2);
    assert.ok(dashAfterBuys.summary.availableCash < 50_000);
  });

  test('8. Concurrent SELL race protection prevents overselling owned shares', async () => {
    const [r1, r2] = await Promise.all([
      placePaperOrderForUser(USER_A, {
        symbol: 'RELIANCE.NS',
        side: 'SELL',
        orderType: 'MARKET',
        quantity: 3,
        idempotencyKey: `idem-race-1-${RUN_ID}`,
      }),
      placePaperOrderForUser(USER_A, {
        symbol: 'RELIANCE.NS',
        side: 'SELL',
        orderType: 'MARKET',
        quantity: 3,
        idempotencyKey: `idem-race-2-${RUN_ID}`,
      }),
    ]);

    const successes = [r1, r2].filter((r) => r.success);
    const failures = [r1, r2].filter((r) => !r.success);
    assert.equal(successes.length, 1, 'Exactly one concurrent sell should succeed');
    assert.equal(failures.length, 1, 'Second concurrent sell must be blocked cleanly');

    const closeRem = await placePaperOrderForUser(USER_A, {
      symbol: 'RELIANCE.NS',
      side: 'SELL',
      orderType: 'MARKET',
      quantity: 1,
      idempotencyKey: `idem-close-rem-${RUN_ID}`,
    });
    assert.equal(closeRem.success, true);

    const oversell = await placePaperOrderForUser(USER_A, {
      symbol: 'RELIANCE.NS',
      side: 'SELL',
      orderType: 'MARKET',
      quantity: 1,
    });
    assert.equal(oversell.success, false);
  });

  test('9. Limit order queueing, cash reservation, cancellation, and backend limit execution sweep', async () => {
    const pendingBuy = await placePaperOrderForUser(USER_A, {
      symbol: 'RELIANCE.NS',
      side: 'BUY',
      orderType: 'LIMIT',
      quantity: 2,
      limitPrice: 1,
      idempotencyKey: `idem-lim-cancel-${RUN_ID}`,
    });
    assert.equal(pendingBuy.success, true, `Limit BUY should queue: ${pendingBuy.error}`);
    assert.equal(pendingBuy.order?.status, 'PENDING');

    const beforeCancel = await getPaperTradingDashboardData(USER_A);
    assert.ok(beforeCancel.summary.reservedCash > 0);

    // User B CANNOT cancel User A's order
    const crossCancel = await cancelPaperOrderForUser(USER_B, pendingBuy.order!.id);
    assert.equal(crossCancel.success, false);

    // User A cancels order -> reserved cash returns to available cash
    const cancelRes = await cancelPaperOrderForUser(USER_A, pendingBuy.order!.id);
    assert.equal(cancelRes.success, true);

    const afterCancel = await getPaperTradingDashboardData(USER_A);
    assert.equal(afterCancel.summary.reservedCash, 0);

    // Place pending LIMIT BUY @ ₹1.00, then adjust limitPriceMinor high to trigger backend sweep execution
    const sweepTarget = await placePaperOrderForUser(USER_A, {
      symbol: 'RELIANCE.NS',
      side: 'BUY',
      orderType: 'LIMIT',
      quantity: 1,
      limitPrice: 1,
      idempotencyKey: `idem-lim-sweep-${RUN_ID}`,
    });
    assert.equal(sweepTarget.success, true);
    assert.equal(sweepTarget.order?.status, 'PENDING');

    await PaperTradingOrder.updateOne(
      { _id: sweepTarget.order!.id },
      { $set: { limitPriceMinor: toMinorUnits(999_999) } }
    );

    const sweep = await processPendingPaperOrders(USER_A);
    assert.equal(sweep.executed, 1);

    const ordersAfterSweep = await getPaperTradingOrdersList(USER_A);
    const executedOrder = ordersAfterSweep.orders.find((o) => o.id === sweepTarget.order!.id);
    assert.equal(executedOrder?.status, 'EXECUTED');
  });

  test('10. User isolation, analytics, transactions immutability, and account reset audit log', async () => {
    const [txA, txB, analyticsA, dashB] = await Promise.all([
      getPaperTradingTransactionsList(USER_A),
      getPaperTradingTransactionsList(USER_B),
      getPaperTradingAnalyticsData(USER_A),
      getPaperTradingDashboardData(USER_B),
    ]);

    assert.ok(txA.transactions.length >= 6);
    assert.equal(txB.transactions.length, 0);
    assert.equal(dashB.positions.length, 0);
    assert.ok(analyticsA && analyticsA.stats.totalTrades >= 6);
    assert.ok(analyticsA.recentTrades.length >= 6);
    assert.ok(analyticsA.chargesBreakdown.stt >= 0);

    await placePaperOrderForUser(USER_A, {
      symbol: 'RELIANCE.NS',
      side: 'BUY',
      orderType: 'LIMIT',
      quantity: 1,
      limitPrice: 1,
    });

    const resetRes = await resetPaperTradingAccountForUser(USER_A, 'Integration test reset verification');
    assert.equal(resetRes.success, true);

    const dashReset = await getPaperTradingDashboardData(USER_A);
    assert.equal(dashReset.account?.currentEpoch, 2);
    assert.equal(dashReset.summary.initialCapital, 50_000);
    assert.equal(dashReset.summary.availableCash, 50_000);
    assert.equal(dashReset.summary.reservedCash, 0);
    assert.equal(dashReset.positions.length, 0);

    const resetLogs = await PaperTradingResetLog.find({ userId: USER_A }).lean();
    assert.equal(resetLogs.length, 1);
    assert.equal(resetLogs[0].previousEpoch, 1);
    assert.ok(resetLogs[0].closedPositionsCount >= 1);
    assert.ok(resetLogs[0].cancelledOrdersCount >= 1);

    const txAfterReset = await getPaperTradingTransactionsList(USER_A);
    assert.equal(txAfterReset.transactions.length, 0);
    const archivedEpochTxCount = await PaperTradingTransaction.countDocuments({
      userId: USER_A,
      accountEpoch: 1,
    });
    assert.equal(archivedEpochTxCount, txA.transactions.length);
  });
});
