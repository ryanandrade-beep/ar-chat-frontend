export type StatusAtendimento = 'waiting' | 'in_progress' | 'on_hold' | 'finished';
export type StatusMensagem = 'queued' | 'processing' | 'sent' | 'delivered' | 'read' | 'failed';
export type TipoMidia = 'image' | 'document' | 'audio' | 'video';

export interface Midia { type: TipoMidia; url: string; fileName?: string | null }

export interface Cliente {
  id: string; name: string; documentId: string; documentType: string; planType: 'prepaid' | 'postpaid';
  balance: number; limit: number; monthlyUsage: number; available: number; active: boolean; createdAt: string;
}

export interface Conversa {
  id: string; recipientId: string; recipientName: string; recipientPhone: string; recipientType: string;
  status: StatusAtendimento; lastMessageContent: string | null; lastMessageTime: string | null; unreadCount: number;
  operatorId: string | null; operatorName: string | null;
  departmentId: string | null; departmentName: string | null; waitingIvr: boolean;
  participants: { id: string; name: string }[];
  attendance: { openedAt: string; startedAt: string | null; firstResponseAt: string | null; finishedAt: string | null; protocol?: string | null } | null;
}

export interface Mensagem {
  id: string; conversationId: string; campaignId: string | null; content: string; media: Midia | null;
  contact: { name: string; phone: string } | null; operatorId: string | null; internal: boolean;
  sentBy: { type: 'client' | 'user' }; automatic: boolean; timestamp: string; priority: 'normal' | 'urgent'; status: StatusMensagem;
  cost: number; attempts: number; updatedAt: string; order?: PedidoDoCatalogo | null;
}

export interface PedidoDoCatalogo {
  items: { productId: string | null; name: string; quantity: number; unitPrice: number; image: string | null }[]; total: number;
}

export interface Destinatario { id: string; type: 'contact' | 'group'; name: string; phone: string; acceptsMarketing: boolean; tags: string[] }

export interface Campanha {
  id: string; name: string; content: string; media: Midia | null; priority: string; totalRecipients: number;
  totalCost: number; createdAt: string; messagesByStatus: Record<string, number>;
  scheduledAt: string | null; intervalSeconds: number; tag: string | null;
}

export interface Canal { id: string; name: string; description: string; available: boolean; connected: boolean; badge: string | null }
export interface Administrador { id: string; name: string; login: string }

export interface Operador { id: string; name: string; email: string; active: boolean; createdAt: string; owner?: boolean; departmentIds?: string[] }
export interface Departamento { id: string; name: string; active: boolean; inIvr?: boolean; general?: boolean; operatorIds?: string[] }

export interface Transacao { id: string; type: 'credit' | 'debit' | 'refund' | 'limit_adjustment' | 'monthly_fee'; amount: number; balanceAfter: number; messageId: string | null; timestamp: string }
