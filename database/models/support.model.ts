import { Schema, model, models, type Document, type Model } from 'mongoose';

export type TicketStatus = 'Open' | 'In Progress' | 'Waiting for User' | 'Resolved' | 'Closed';
export type TicketPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export interface SupportTicketDoc extends Document {
  ticketId: string;
  userId: string;
  userEmail: string;
  userName: string;
  category: string;
  subject: string;
  description: string;
  priority: TicketPriority;
  status: TicketStatus;
  isBugReport: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SupportTicketSchema = new Schema<SupportTicketDoc>(
  {
    ticketId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    userEmail: { type: String, required: true },
    userName: { type: String, required: true },
    category: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    priority: { type: String, enum: ['Low', 'Medium', 'High', 'Urgent'], default: 'Medium' },
    status: {
      type: String,
      enum: ['Open', 'In Progress', 'Waiting for User', 'Resolved', 'Closed'],
      default: 'Open',
      index: true,
    },
    isBugReport: { type: Boolean, default: false },
  },
  { timestamps: true }
);
SupportTicketSchema.index({ userId: 1, createdAt: -1 });

export interface SupportMessageDoc extends Document {
  ticketId: string;
  senderId: string;
  senderName: string;
  senderRole: 'user' | 'agent';
  body: string;
  isInternalNote: boolean;
  createdAt: Date;
}

const SupportMessageSchema = new Schema<SupportMessageDoc>(
  {
    ticketId: { type: String, required: true, index: true },
    senderId: { type: String, required: true },
    senderName: { type: String, required: true },
    senderRole: { type: String, enum: ['user', 'agent'], required: true },
    body: { type: String, required: true, trim: true },
    isInternalNote: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export interface SupportAttachmentDoc extends Document {
  ticketId: string;
  messageId?: string;
  userId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  createdAt: Date;
}

const SupportAttachmentSchema = new Schema<SupportAttachmentDoc>(
  {
    ticketId: { type: String, required: true, index: true },
    messageId: { type: String },
    userId: { type: String, required: true },
    fileName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    dataUrl: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export interface SupportAgentAssignmentDoc extends Document {
  ticketId: string;
  agentEmail: string;
  assignedBy: string;
  createdAt: Date;
}

const SupportAgentAssignmentSchema = new Schema<SupportAgentAssignmentDoc>(
  {
    ticketId: { type: String, required: true, unique: true, index: true },
    agentEmail: { type: String, required: true },
    assignedBy: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export interface SupportFAQDoc extends Document {
  category: string;
  question: string;
  answer: string;
  order: number;
}

const SupportFAQSchema = new Schema<SupportFAQDoc>(
  {
    category: { type: String, required: true, index: true },
    question: { type: String, required: true },
    answer: { type: String, required: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export interface SupportAuditLogDoc extends Document {
  ticketId: string;
  actorId: string;
  actorEmail: string;
  action: string;
  details?: string;
  createdAt: Date;
}

const SupportAuditLogSchema = new Schema<SupportAuditLogDoc>(
  {
    ticketId: { type: String, required: true, index: true },
    actorId: { type: String, required: true },
    actorEmail: { type: String, required: true },
    action: { type: String, required: true },
    details: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const SupportTicket: Model<SupportTicketDoc> =
  (models?.SupportTicket as Model<SupportTicketDoc>) ||
  model<SupportTicketDoc>('SupportTicket', SupportTicketSchema);

export const SupportMessage: Model<SupportMessageDoc> =
  (models?.SupportMessage as Model<SupportMessageDoc>) ||
  model<SupportMessageDoc>('SupportMessage', SupportMessageSchema);

export const SupportAttachment: Model<SupportAttachmentDoc> =
  (models?.SupportAttachment as Model<SupportAttachmentDoc>) ||
  model<SupportAttachmentDoc>('SupportAttachment', SupportAttachmentSchema);

export const SupportAgentAssignment: Model<SupportAgentAssignmentDoc> =
  (models?.SupportAgentAssignment as Model<SupportAgentAssignmentDoc>) ||
  model<SupportAgentAssignmentDoc>('SupportAgentAssignment', SupportAgentAssignmentSchema);

export const SupportFAQ: Model<SupportFAQDoc> =
  (models?.SupportFAQ as Model<SupportFAQDoc>) ||
  model<SupportFAQDoc>('SupportFAQ', SupportFAQSchema);

export const SupportAuditLog: Model<SupportAuditLogDoc> =
  (models?.SupportAuditLog as Model<SupportAuditLogDoc>) ||
  model<SupportAuditLogDoc>('SupportAuditLog', SupportAuditLogSchema);
