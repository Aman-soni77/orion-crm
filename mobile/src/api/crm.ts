export interface SalespersonRef {
  id: string;
  firstName: string;
  lastName: string;
  email?: string;
}

export interface CustomerRecord {
  id: string;
  companyName: string;
  legalName: string | null;
  type: "CUSTOMER" | "DEALER";
  email: string | null;
  phone: string | null;
  city: string | null;
  state: string | null;
  requirementNotes: string | null;
  isActive: boolean;
  assignedSalesperson: SalespersonRef | null;
  territory: { id: string; name: string; code: string } | null;
  contacts: { id: string; name: string; designation: string | null; email: string | null; phone: string | null; isPrimary: boolean }[];
}

export interface CustomerHistory {
  enquiries: {
    id: string;
    enquiryNumber: string;
    status: string;
    source: string;
    message: string;
    createdAt: string;
    lead: { id: string; leadNumber: string; status: string } | null;
  }[];
  leads: {
    id: string;
    leadNumber: string;
    status: string;
    title: string | null;
    assignedSalesperson: SalespersonRef | null;
  }[];
  visits: {
    id: string;
    status: string;
    checkInAt: string | null;
    checkOutAt: string | null;
    outcome: string | null;
    meetingReportNotes: string | null;
    salesperson: SalespersonRef;
  }[];
}

export interface LeadRecord {
  id: string;
  leadNumber: string;
  status: "NEW" | "ASSIGNED" | "IN_PROGRESS" | "CONVERTED" | "LOST";
  source: "APP" | "FIELD";
  title: string | null;
  notes: string | null;
  lostReason: string | null;
  prospectCompany: string | null;
  customer: { id: string; companyName: string; city: string | null } | null;
  assignedSalesperson: SalespersonRef | null;
  territory: { id: string; name: string; code: string } | null;
  enquiry: { id: string; enquiryNumber: string; message: string } | null;
}

export interface VisitRecord {
  id: string;
  status: string;
  customer: { id: string; companyName: string; city: string | null };
  salesperson: SalespersonRef;
  lead: { id: string; leadNumber: string; status: string } | null;
  checkInAt: string | null;
  checkInLat: number | null;
  checkInLng: number | null;
  checkOutAt: string | null;
  meetingReportNotes: string | null;
  outcome: string | null;
  nextAction: string | null;
}

export interface FollowUpRecord {
  id: string;
  dueAt: string;
  note: string;
  completedAt: string | null;
  overdue: boolean;
  customer: { id: string; companyName: string } | null;
  lead: { id: string; leadNumber: string } | null;
}

export interface EnquiryRecord {
  id: string;
  enquiryNumber: string;
  status: string;
  source: string;
  message: string;
  customer: { id: string; companyName: string } | null;
  guest: { name: string | null; company: string | null; phone: string | null; email: string | null } | null;
  lead: { id: string; leadNumber: string } | null;
  products?: {
    product: { id: string; sku: string; name: string; slug: string; segment: string } | null;
    quantity: number | null;
    unit: string | null;
    notes: string | null;
  }[];
  createdAt?: string;
  updatedAt?: string;
}

export interface PerformanceReport {
  totals: { visitsDone: number; leadsConverted: number };
  bySalesperson: { salesperson: SalespersonRef & { role: string }; visitsDone: number; leadsConverted: number }[];
  byTerritory: { territory: { id: string; name: string; code: string }; visitsDone: number; leadsConverted: number }[];
}
