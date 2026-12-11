export type CatalogueStackParamList = {
  ProductList: undefined;
  ProductDetail: { productId: string; productName?: string };
  EnquiryForm: { productId: string; productName: string };
};

export type AccountStackParamList = {
  Account: undefined;
};

export type WorkStackParamList = {
  WorkHub: undefined;
};

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
};

export type MainTabParamList = {
  Catalogue: undefined;
  Work: undefined;
  Account: undefined;
};

export type RootStackParamList = {
  Main: undefined;
  Auth: undefined;
  CustomerList: undefined;
  CustomerDetail: { customerId: string };
  CustomerForm: { customerId?: string };
  LeadList: { mine?: boolean };
  LeadDetail: { leadId: string };
  LeadForm: undefined;
  StartVisit: { customerId: string; customerName?: string; leadId?: string };
  VisitSession: { visitId: string };
  VisitReport: { visitId: string };
  VisitHistory: undefined;
  FollowUpList: undefined;
  TeamLeads: undefined;
  Performance: undefined;
  EnquiryInbox: undefined;
  EnquiryConvert: { enquiryId: string; companyName?: string };
  QuotationList: undefined;
  CreateQuotation: { customerId?: string; leadId?: string };
  QuotationDetail: { quotationId: string };
  PendingApprovals: undefined;
  OrderList: undefined;
  OrderDetail: { orderId: string };
  PoUpload: { orderId: string };
  Inventory: undefined;
  ProductionBoard: undefined;
  DispatchForm: { orderId: string };
  InvoiceList: { outstanding?: boolean } | undefined;
  InvoiceDetail: { invoiceId: string };
  RecordPayment: { invoiceId: string };
  OrderPipeline: undefined;
  Dashboard: undefined;
  Notifications: undefined;
  Reports: undefined;
};
