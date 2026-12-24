'use client';

import { useState } from 'react';

export const COMPANY_DOMAINS: Record<string, string> = {
  RELIANCE: 'ril.com',
  TCS: 'tcs.com',
  HDFCBANK: 'hdfcbank.com',
  INFY: 'infosys.com',
  ICICIBANK: 'icicibank.com',
  SBIN: 'sbi.co.in',
  ITC: 'itcportal.com',
  BHARTIARTL: 'airtel.in',
  LT: 'larsentoubro.com',
  TATAMOTORS: 'tatamotors.com',
  KOTAKBANK: 'kotak.com',
  AXISBANK: 'axisbank.com',
  WIPRO: 'wipro.com',
  HCLTECH: 'hcltech.com',
  MARUTI: 'marutisuzuki.com',
  SUNPHARMA: 'sunpharma.com',
  ASIANPAINT: 'asianpaints.com',
  TITAN: 'titancompany.in',
  BAJFINANCE: 'bajajfinserv.in',
  BAJAJFINSV: 'bajajfinserv.in',
  ULTRACEMCO: 'ultratechcement.com',
  NESTLEIND: 'nestle.in',
  POWERGRID: 'powergrid.in',
  NTPC: 'ntpc.co.in',
  ONGC: 'ongcindia.com',
  COALINDIA: 'coalindia.in',
  ADANIENT: 'adani.com',
  ADANIPORTS: 'adaniports.com',
  JSWSTEEL: 'jsw.in',
  TATASTEEL: 'tatasteel.com',
  HINDALCO: 'hindalco.com',
  TECHM: 'techmahindra.com',
  DRREDDY: 'drreddys.com',
  CIPLA: 'cipla.com',
  DIVISLAB: 'divislabs.com',
  'BAJAJ-AUTO': 'bajajauto.com',
  EICHERMOT: 'eichermotors.com',
  HEROMOTOCO: 'heromotocorp.com',
  BRITANNIA: 'britannia.co.in',
  HINDUNILVR: 'hul.co.in',
  INDUSINDBK: 'indusind.com',
  ZOMATO: 'zomato.com',
  ETERNAL: 'zomato.com',
  SWIGGY: 'swiggy.com',
  IRCTC: 'irctc.co.in',
  PAYTM: 'paytm.com',
  NYKAA: 'nykaa.com',
  DMART: 'dmartindia.com',
  TRENT: 'trentlimited.com',
  JIOFIN: 'jfs.in',
  HAL: 'hal-india.co.in',
  BEL: 'bel-india.in',
  TRIVENI: 'trivenigroup.com',
  VEDL: 'vedantalimited.com',
  BPCL: 'bharatpetroleum.in',
  IOC: 'iocl.com',
  GRASIM: 'grasim.com',
  APOLLOHOSP: 'apollohospitals.com',
  PIDILITIND: 'pidilite.com',
  GODREJCP: 'godrejcp.com',
  DABUR: 'dabur.com',
  MARICO: 'marico.com',
  HAVELLS: 'havells.com',
  SIEMENS: 'siemens.com',
  ABB: 'abb.com',
  POLYCAB: 'polycab.com',
  DLF: 'dlf.in',
  INDIGO: 'goindigo.in',
  MOTHERSON: 'motherson.com',
  TATAPOWER: 'tatapower.com',
  TATACONSUM: 'tataconsumer.com',
  SBILIFE: 'sbilife.co.in',
  HDFCLIFE: 'hdfclife.com',
  ICICIGI: 'icicilombard.com',
  BAJAJHLDNG: 'bajajauto.com',
  CHOLAFIN: 'cholamandalam.com',
  SHRIRAMFIN: 'shriramfinance.in',
  PNB: 'pnbindia.in',
  BANKBARODA: 'bankofbaroda.in',
  CANBK: 'canarabank.com',
  UNIONBANK: 'unionbankofindia.co.in',
  IDFCFIRSTB: 'idfcfirstbank.com',
  FEDERALBNK: 'federalbank.co.in',
  YESBANK: 'yesbank.in',
};

export default function StockLogo({
  ticker,
  positive = true,
  size = 'md',
}: {
  ticker: string;
  positive?: boolean;
  size?: 'sm' | 'md';
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const cleanTicker = ticker.replace(/\.(NS|BO)$/i, '').toUpperCase();
  const domain = COMPANY_DOMAINS[cleanTicker];
  const sizeClass = size === 'sm' ? 'h-7 w-7 rounded-md' : 'h-9 w-9 rounded-lg';

  if (domain && !imgFailed) {
    return (
      <div
        className={`${sizeClass} border border-[var(--border)] bg-white p-1 flex items-center justify-center shrink-0 overflow-hidden`}
      >
        <img
          src={`https://www.google.com/s2/favicons?domain=${domain}&sz=64`}
          alt={cleanTicker}
          className="h-full w-full object-contain"
          loading="lazy"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} border font-mono font-bold text-[11px] flex items-center justify-center shrink-0 ${
        positive
          ? 'bg-emerald-500/12 border-emerald-500/25 text-emerald-500'
          : 'bg-red-500/12 border-red-500/25 text-red-500'
      }`}
    >
      {cleanTicker.slice(0, 2)}
    </div>
  );
}
