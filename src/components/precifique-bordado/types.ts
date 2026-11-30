export interface MaterialItem {
  id: string;
  name: string;
  cost: number;
  quantity: number;
}

export interface Quote {
  id?: string;
  userId: string;
  clientName: string;
  projectName: string;
  points: number;
  valuePerThousandPoints: number;
  timeMinutes: number;
  energyCostPerHour: number;
  laborCostPerHour?: number;
  maintenanceCostPerHour?: number;
  fabrics: MaterialItem[];
  interlinings: MaterialItem[];
  materials: MaterialItem[];
  supplies: number[];
  profitPercentage: number;
  totalCost: number;
  finalPrice: number;
  productImage?: string;
  clientLogo?: string;
  // Novos campos avançados de precificação de bordado
  quantity?: number;
  depreciationCostPerHour?: number;
  threadCalculationMode?: 'auto' | 'manual';
  threadRatePerThousand?: number;
  manualThreadCost?: number;
  prepFinishTimeMin?: number;
  matrixCost?: number;
  matrixSplit?: boolean;
  pieceProvidedBy?: 'artisan' | 'client';
  paymentFeePercent?: number;
  otherSalesExpenses?: number;
  pricingStrategy?: 'markup' | 'margin';
  unitCost?: number;
  unitPrice?: number;
  totalPrice?: number;
  createdAt: any;
  updatedAt: any;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  createdAt: any;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}
