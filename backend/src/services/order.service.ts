import crypto from "crypto";
import {
  DispatchStatus,
  FulfillmentType,
  OrderStatus,
  PaymentMethod,
  PaymentRecordStatus,
  PaymentStatus,
  Prisma,
  ProductionJobStatus,
  QuotationStatus,
  Role,
} from "@prisma/client";
import { prisma } from "../lib/prisma";
import { storeFile } from "../lib/storage";
import { Actor, customerScope } from "../middleware/scope";
import { AppError } from "../utils/AppError";
import { buildInvoicePdf } from "./invoicePdf.service";
import { notifyCustomerUsers, notifyRoles, notifyUsers, safeNotify } from "./notification.service";

const STATUSES_REQUIRING_PO: OrderStatus[] = [
  OrderStatus.CONFIRMED,
  OrderStatus.IN_PRODUCTION,
  OrderStatus.READY_TO_DISPATCH,
  OrderStatus.DISPATCHED,
  OrderStatus.DELIVERED,
];

const CONVERT_ROLES: Role[] = [Role.SALES_EXECUTIVE, Role.SALES_HEAD, Role.REGIONAL_SALES_MANAGER, Role.SUPER_ADMIN];
const PO_ROLES: Role[] = [
  Role.SALES_EXECUTIVE,
  Role.SALES_HEAD,
  Role.ACCOUNTS_TEAM,
  Role.OPERATIONS_TEAM,
  Role.SUPER_ADMIN,
];
const CONFIRM_ROLES: Role[] = [
  Role.SALES_EXECUTIVE,
  Role.SALES_HEAD,
  Role.ACCOUNTS_TEAM,
  Role.OPERATIONS_TEAM,
  Role.SUPER_ADMIN,
];
const OPS_ROLES: Role[] = [Role.OPERATIONS_TEAM, Role.SUPER_ADMIN];
const PAYMENT_ROLES: Role[] = [Role.ACCOUNTS_TEAM, Role.DIRECTOR_MANAGEMENT, Role.SUPER_ADMIN];
const INVOICE_ROLES: Role[] = [Role.ACCOUNTS_TEAM, Role.DIRECTOR_MANAGEMENT, Role.SUPER_ADMIN, Role.SALES_HEAD];

type Tx = Omit<typeof prisma, "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends">;

const orderInclude = {
  customer: { select: { id: true, companyName: true, city: true } },
  createdBy: { select: { id: true, firstName: true, lastName: true } },
  poVerifiedBy: { select: { id: true, firstName: true, lastName: true, role: true } },
  quotation: { select: { id: true, quotationNumber: true, status: true } },
  salesOrder: true,
  lineItems: {
    include: {
      productionJob: true,
      product: { select: { id: true, sku: true, name: true, unit: true } },
    },
  },
  productionJobs: { orderBy: { createdAt: "asc" as const } },
  dispatches: {
    orderBy: { createdAt: "asc" as const },
    include: { dispatchedBy: { select: { id: true, firstName: true, lastName: true } } },
  },
  invoices: {
    include: {
      lines: true,
      payments: { orderBy: { createdAt: "asc" as const } },
    },
  },
} satisfies Prisma.OrderInclude;

type OrderRecord = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

function money(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function num(value: Prisma.Decimal | number | null | undefined): number {
  if (value == null) return 0;
  return Number(value);
}

function suffix(): string {
  return crypto.randomBytes(3).toString("hex").toUpperCase();
}

/**
 * Orders move to confirmed only after PO verification is marked complete.
 * Later fulfilment statuses keep the same requirement.
 */
export function assertOrderCanEnterStatus(
  order: { poVerifiedAt: Date | null; poVerifiedById: string | null; poNumber?: string | null },
  nextStatus: OrderStatus,
): void {
  if (!STATUSES_REQUIRING_PO.includes(nextStatus)) return;
  if (!order.poVerifiedAt || !order.poVerifiedById || !order.poNumber) {
    throw new AppError(409, "Order cannot be confirmed until PO verification is complete");
  }
}

async function orderScope(actor: Actor): Promise<Prisma.OrderWhereInput> {
  if (actor.role === Role.CUSTOMER_DEALER) return { customerId: actor.customerId ?? "__none__" };
  if (actor.role === Role.SALES_EXECUTIVE || actor.role === Role.REGIONAL_SALES_MANAGER) {
    return { customer: await customerScope(actor) };
  }
  return {};
}

async function loadOrder(id: string): Promise<OrderRecord> {
  const order = await prisma.order.findUnique({ where: { id }, include: orderInclude });
  if (!order) throw new AppError(404, "Order not found");
  return order;
}

async function assertOrderAccess(actor: Actor, id: string): Promise<OrderRecord> {
  const scope = await orderScope(actor);
  const visible = await prisma.order.findFirst({ where: { id, ...scope }, select: { id: true } });
  if (!visible) throw new AppError(404, "Order not found");
  return loadOrder(id);
}

function serializeOrder(order: OrderRecord) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    quotationId: order.quotationId,
    quotationNumber: order.quotationNumber ?? order.quotation.quotationNumber,
    customerId: order.customerId,
    customer: order.customer,
    customerSnapshot: {
      name: order.customerName,
      legalName: order.customerLegalName,
      email: order.customerEmail,
      phone: order.customerPhone,
      address: order.customerAddress,
      taxId: order.customerTaxId,
      city: order.customerCity,
      state: order.customerState,
      country: order.customerCountry,
    },
    createdBy: order.createdBy,
    fulfillmentType: order.fulfillmentType,
    status: order.status,
    dispatchStatus: order.dispatchStatus,
    paymentStatus: order.paymentStatus,
    poNumber: order.poNumber,
    poDocumentUrl: order.poDocumentUrl,
    poFileName: order.poFileName,
    poVerifiedAt: order.poVerifiedAt,
    poVerifiedBy: order.poVerifiedBy,
    confirmedAt: order.confirmedAt,
    acceptedAt: order.acceptedAt,
    notes: order.notes,
    currency: order.currency,
    subtotal: num(order.subtotal),
    discountAmount: num(order.discountAmount),
    taxAmount: num(order.taxAmount),
    totalAmount: num(order.totalAmount),
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    salesOrder: order.salesOrder
      ? {
          id: order.salesOrder.id,
          salesOrderNumber: order.salesOrder.salesOrderNumber,
          issuedAt: order.salesOrder.issuedAt,
        }
      : null,
    lineItems: order.lineItems.map((line) => ({
      id: line.id,
      productId: line.productId,
      description: line.description,
      productName: line.productName ?? line.product.name,
      productSku: line.productSku ?? line.product.sku,
      unit: line.unit ?? line.product.unit,
      quantity: num(line.quantity),
      unitPrice: num(line.unitPrice),
      discountPercent: num(line.discountPercent),
      lineTotal: num(line.lineTotal),
      fulfillmentType: line.fulfillmentType,
      reservedQuantity: num(line.reservedQuantity),
      stockNote: line.stockNote,
      productionJob: line.productionJob
        ? {
            id: line.productionJob.id,
            jobNumber: line.productionJob.jobNumber,
            status: line.productionJob.status,
            quantity: num(line.productionJob.quantity),
          }
        : null,
    })),
    productionJobs: order.productionJobs.map((job) => ({
      id: job.id,
      jobNumber: job.jobNumber,
      orderLineItemId: job.orderLineItemId,
      productId: job.productId,
      quantity: num(job.quantity),
      status: job.status,
      notes: job.notes,
      startedAt: job.startedAt,
      completedAt: job.completedAt,
    })),
    dispatches: order.dispatches.map((dispatch) => ({
      id: dispatch.id,
      dispatchedAt: dispatch.dispatchedAt,
      carrier: dispatch.carrier,
      transportDetails: dispatch.transportDetails,
      trackingReference: dispatch.trackingReference,
      deliveryStatus: dispatch.deliveryStatus,
      deliveredAt: dispatch.deliveredAt,
      dispatchedBy: dispatch.dispatchedBy,
    })),
    invoices: order.invoices.map((invoice) => serializeInvoice(invoice)),
  };
}

function serializeInvoice(
  invoice: OrderRecord["invoices"][number] & { order?: { id: string; orderNumber: string; customerId: string } },
) {
  return {
    id: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    orderId: invoice.orderId,
    orderNumber: invoice.orderNumber,
    customerName: invoice.customerName,
    status: invoice.status,
    paymentStatus: invoice.paymentStatus,
    issueDate: invoice.issueDate,
    dueDate: invoice.dueDate,
    currency: invoice.currency,
    subtotal: num(invoice.subtotal),
    discountAmount: num(invoice.discountAmount),
    taxAmount: num(invoice.taxAmount),
    totalAmount: num(invoice.totalAmount),
    amountPaid: num(invoice.amountPaid),
    amountDue: num(invoice.amountDue),
    pdfUrl: invoice.pdfUrl,
    pdfGeneratedAt: invoice.pdfGeneratedAt,
    createdAt: invoice.createdAt,
    lines: invoice.lines.map((line) => ({
      id: line.id,
      productId: line.productId,
      description: line.description,
      productName: line.productName,
      productSku: line.productSku,
      unit: line.unit,
      quantity: num(line.quantity),
      unitPrice: num(line.unitPrice),
      discountPercent: num(line.discountPercent),
      lineTotal: num(line.lineTotal),
    })),
    payments: invoice.payments.map((payment) => ({
      id: payment.id,
      amount: num(payment.amount),
      method: payment.method,
      status: payment.status,
      reference: payment.reference,
      paidAt: payment.paidAt,
      notes: payment.notes,
      recordedById: payment.recordedById,
      createdAt: payment.createdAt,
    })),
  };
}

export async function listOrders(actor: Actor, query: { status?: OrderStatus; customerId?: string }) {
  const scope = await orderScope(actor);
  const rows = await prisma.order.findMany({
    where: {
      AND: [scope, query.status ? { status: query.status } : {}, query.customerId ? { customerId: query.customerId } : {}],
    },
    include: orderInclude,
    orderBy: { updatedAt: "desc" },
    take: 200,
  });
  return rows.map(serializeOrder);
}

export async function getOrder(actor: Actor, id: string) {
  return serializeOrder(await assertOrderAccess(actor, id));
}

export async function orderPipeline(actor: Actor) {
  if (
    actor.role !== Role.DIRECTOR_MANAGEMENT &&
    actor.role !== Role.SUPER_ADMIN &&
    actor.role !== Role.SALES_HEAD &&
    actor.role !== Role.OPERATIONS_TEAM &&
    actor.role !== Role.ACCOUNTS_TEAM
  ) {
    throw new AppError(403, "Order pipeline is available to management and operations roles");
  }
  const scope = await orderScope(actor);
  const groups = await prisma.order.groupBy({
    by: ["status"],
    where: scope,
    _count: { _all: true },
    _sum: { totalAmount: true },
  });
  return groups.map((group) => ({
    status: group.status,
    count: group._count._all,
    value: num(group._sum.totalAmount),
  }));
}

export async function convertAcceptedQuotation(actor: Actor, quotationId: string) {
  if (!CONVERT_ROLES.includes(actor.role)) throw new AppError(403, "You cannot convert quotations into orders");

  const quotation = await prisma.quotation.findUnique({
    where: { id: quotationId },
    include: {
      customer: true,
      lineItems: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        include: { product: { select: { sku: true, name: true, unit: true } } },
      },
      order: { select: { id: true } },
    },
  });
  if (!quotation) throw new AppError(404, "Quotation not found");

  if (actor.role === Role.SALES_EXECUTIVE || actor.role === Role.REGIONAL_SALES_MANAGER) {
    const scope = await customerScope(actor);
    const allowed = await prisma.customer.findFirst({ where: { id: quotation.customerId, ...scope } });
    if (!allowed) throw new AppError(404, "Quotation not found");
  }

  if (quotation.order) return getOrder(actor, quotation.order.id);
  if (quotation.status !== QuotationStatus.ACCEPTED) {
    throw new AppError(409, "An order can be created only from an accepted quotation");
  }
  if (!quotation.lineItems.length) throw new AppError(400, "Accepted quotation has no line items");

  const customer = quotation.customer;
  const address = [customer.addressLine1, customer.addressLine2, customer.city, customer.state, customer.postalCode, customer.country]
    .filter(Boolean)
    .join(", ");

  const created = await prisma.$transaction(async (tx) => {
    const order = await tx.order.create({
      data: {
        orderNumber: `ORD-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${suffix()}`,
        quotationId: quotation.id,
        customerId: quotation.customerId,
        createdById: actor.id,
        fulfillmentType: FulfillmentType.STOCK,
        status: OrderStatus.PENDING_PO_VERIFICATION,
        currency: quotation.currency,
        notes: quotation.notes,
        quotationNumber: quotation.quotationNumber,
        customerName: customer.companyName,
        customerLegalName: customer.legalName,
        customerEmail: customer.email,
        customerPhone: customer.phone,
        customerAddress: address || null,
        customerTaxId: customer.taxId,
        customerCity: customer.city,
        customerState: customer.state,
        customerCountry: customer.country,
        subtotal: quotation.subtotal,
        discountAmount: quotation.discountAmount,
        taxAmount: quotation.taxAmount,
        totalAmount: quotation.totalAmount,
        acceptedAt: new Date(),
        lineItems: {
          create: quotation.lineItems.map((line) => ({
            productId: line.productId,
            description: line.description,
            productName: line.product.name,
            productSku: line.product.sku,
            unit: line.product.unit,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            discountPercent: line.discountPercent,
            lineTotal: line.lineTotal,
          })),
        },
      },
    });

    await tx.salesOrder.create({
      data: {
        salesOrderNumber: `SO-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${suffix()}`,
        orderId: order.id,
        issuedById: actor.id,
        notes: `Converted from ${quotation.quotationNumber}`,
      },
    });

    return order.id;
  });

  return getOrder(actor, created);
}

export async function recordPurchaseOrder(
  actor: Actor,
  orderId: string,
  input: { poNumber?: string; file?: { originalname: string; mimetype: string; buffer: Buffer } },
) {
  if (!PO_ROLES.includes(actor.role)) throw new AppError(403, "You cannot record a purchase order");
  const order = await assertOrderAccess(actor, orderId);
  if (order.status === OrderStatus.CANCELLED) throw new AppError(409, "A cancelled order cannot receive a purchase order");
  if (order.confirmedAt) throw new AppError(409, "Purchase order cannot be changed after confirmation");

  let document: { url: string; key: string; name: string } | null = null;
  if (input.file) {
    const stored = await storeFile({
      folder: "purchase-orders",
      originalName: input.file.originalname,
      mimeType: input.file.mimetype || "application/octet-stream",
      body: input.file.buffer,
    });
    document = { url: stored.url, key: stored.key, name: input.file.originalname };
    await prisma.storedFile.create({
      data: {
        storageKey: stored.key,
        url: stored.url,
        bucket: stored.bucket,
        mimeType: input.file.mimetype,
        sizeBytes: input.file.buffer.length,
        uploadedById: actor.id,
      },
    });
  }

  const poNumber = input.poNumber?.trim() || order.poNumber;
  if (!poNumber) throw new AppError(400, "PO number is required");

  await prisma.order.update({
    where: { id: orderId },
    data: {
      poNumber,
      ...(document
        ? { poDocumentUrl: document.url, poStorageKey: document.key, poFileName: document.name }
        : {}),
    },
  });
  return getOrder(actor, orderId);
}

export async function markPurchaseOrderVerified(orderId: string, verifiedById: string, poNumber?: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw new AppError(404, "Order not found");
  if (order.status === OrderStatus.CANCELLED) throw new AppError(409, "A cancelled order cannot be verified");

  return prisma.order.update({
    where: { id: orderId },
    data: {
      poNumber: poNumber ?? order.poNumber,
      poVerifiedAt: new Date(),
      poVerifiedById: verifiedById,
      status: OrderStatus.PO_VERIFIED,
    },
  });
}

export async function verifyPurchaseOrder(actor: Actor, orderId: string, poNumber?: string) {
  if (actor.role !== Role.ACCOUNTS_TEAM && actor.role !== Role.SUPER_ADMIN) {
    throw new AppError(403, "Only Accounts can verify a purchase order");
  }
  const order = await assertOrderAccess(actor, orderId);
  const nextNumber = poNumber?.trim() || order.poNumber;
  if (!nextNumber) throw new AppError(409, "Record a PO number before verification");
  if (!order.poDocumentUrl) throw new AppError(409, "Upload the customer PO document before verification");
  if (order.status !== OrderStatus.PENDING_PO_VERIFICATION && order.status !== OrderStatus.DRAFT && order.status !== OrderStatus.PO_VERIFIED) {
    throw new AppError(409, "This order is not waiting for PO verification");
  }
  await markPurchaseOrderVerified(orderId, actor.id, nextNumber);
  return getOrder(actor, orderId);
}

async function reserveLine(tx: Tx, productId: string, quantity: number): Promise<{ reserved: boolean; note: string }> {
  await tx.inventoryItem.upsert({
    where: { productId },
    update: {},
    create: { productId, availableQty: 0, reservedQty: 0 },
  });
  await tx.$queryRaw`SELECT id FROM inventory_items WHERE "productId" = ${productId} FOR UPDATE`;
  const item = await tx.inventoryItem.findUnique({ where: { productId } });
  if (!item) return { reserved: false, note: "Insufficient stock" };
  const free = money(num(item.availableQty) - num(item.reservedQty));
  if (free + 0.001 < quantity) {
    return {
      reserved: false,
      note: `Insufficient stock: ${free.toFixed(2)} available, ${quantity.toFixed(2)} required. Line moved to custom production.`,
    };
  }
  await tx.inventoryItem.update({
    where: { productId },
    data: { reservedQty: money(num(item.reservedQty) + quantity) },
  });
  return { reserved: true, note: `Reserved ${quantity.toFixed(2)} from stock` };
}

export async function confirmOrder(orderId: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw new AppError(404, "Order not found");
  assertOrderCanEnterStatus(order, OrderStatus.CONFIRMED);
  return prisma.order.update({
    where: { id: orderId },
    data: { status: OrderStatus.CONFIRMED, confirmedAt: new Date() },
  });
}

export async function confirmOrderForActor(actor: Actor, orderId: string) {
  if (!CONFIRM_ROLES.includes(actor.role)) throw new AppError(403, "You cannot confirm this order");
  const order = await assertOrderAccess(actor, orderId);
  if (order.status !== OrderStatus.PO_VERIFIED && order.status !== OrderStatus.PENDING_PO_VERIFICATION) {
    if (order.status === OrderStatus.CONFIRMED || order.status === OrderStatus.IN_PRODUCTION) {
      return serializeOrder(order);
    }
    throw new AppError(409, "Only a PO-verified order can be confirmed");
  }
  assertOrderCanEnterStatus(order, OrderStatus.CONFIRMED);

  await prisma.$transaction(async (tx) => {
    let anyProduction = false;
    for (const line of order.lineItems) {
      const quantity = num(line.quantity);
      const reservation = await reserveLine(tx, line.productId, quantity);
      if (reservation.reserved) {
        await tx.orderLineItem.update({
          where: { id: line.id },
          data: {
            fulfillmentType: FulfillmentType.STOCK,
            reservedQuantity: quantity,
            stockNote: reservation.note,
          },
        });
      } else {
        anyProduction = true;
        await tx.orderLineItem.update({
          where: { id: line.id },
          data: {
            fulfillmentType: FulfillmentType.CUSTOM_PRODUCTION,
            reservedQuantity: 0,
            stockNote: reservation.note,
          },
        });
        await tx.productionJob.create({
          data: {
            jobNumber: `PJ-${suffix()}${suffix()}`,
            orderId: order.id,
            orderLineItemId: line.id,
            productId: line.productId,
            quantity: line.quantity,
            status: ProductionJobStatus.QUEUED,
            notes: reservation.note,
          },
        });
      }
    }

    const nextStatus = anyProduction ? OrderStatus.IN_PRODUCTION : OrderStatus.CONFIRMED;
    assertOrderCanEnterStatus(order, nextStatus);
    await tx.order.update({
      where: { id: order.id },
      data: {
        status: nextStatus,
        confirmedAt: new Date(),
        fulfillmentType: anyProduction ? FulfillmentType.CUSTOM_PRODUCTION : FulfillmentType.STOCK,
      },
    });
  });

  await safeNotify(async () => {
    const customer = await prisma.customer.findUnique({
      where: { id: order.customerId },
      select: { assignedSalespersonId: true },
    });
    await notifyUsers(
      [order.createdById, customer?.assignedSalespersonId],
      "ORDER_CONFIRMED",
      "Order confirmed",
      `${order.orderNumber} was confirmed`,
      { entityType: "ORDER", entityId: order.id },
    );
    await notifyCustomerUsers(order.customerId, "ORDER_CONFIRMED", "Order confirmed", `${order.orderNumber} was confirmed`, {
      entityType: "ORDER",
      entityId: order.id,
    });
  });

  return getOrder(actor, orderId);
}

function lineReady(line: OrderRecord["lineItems"][number]): boolean {
  if (line.fulfillmentType === FulfillmentType.STOCK) return num(line.reservedQuantity) >= num(line.quantity);
  if (line.fulfillmentType === FulfillmentType.CUSTOM_PRODUCTION) {
    return line.productionJob?.status === ProductionJobStatus.COMPLETED;
  }
  return false;
}

export async function markReadyToDispatch(actor: Actor, orderId: string) {
  if (!OPS_ROLES.includes(actor.role) && actor.role !== Role.SALES_HEAD) {
    throw new AppError(403, "Only Operations can mark an order ready to dispatch");
  }
  const order = await assertOrderAccess(actor, orderId);
  assertOrderCanEnterStatus(order, OrderStatus.READY_TO_DISPATCH);
  if (order.status !== OrderStatus.CONFIRMED && order.status !== OrderStatus.IN_PRODUCTION) {
    throw new AppError(409, "Order must be confirmed before it can be ready to dispatch");
  }
  if (!order.lineItems.length || !order.lineItems.every(lineReady)) {
    throw new AppError(409, "All lines must be reserved from stock or have completed production");
  }
  await prisma.order.update({ where: { id: orderId }, data: { status: OrderStatus.READY_TO_DISPATCH } });
  return getOrder(actor, orderId);
}

export async function dispatchOrder(
  actor: Actor,
  orderId: string,
  input: { carrier: string; trackingReference?: string; transportDetails?: string; dispatchedAt?: string },
) {
  if (!OPS_ROLES.includes(actor.role)) throw new AppError(403, "Only Operations can dispatch an order");
  const order = await assertOrderAccess(actor, orderId);
  assertOrderCanEnterStatus(order, OrderStatus.DISPATCHED);
  if (order.status !== OrderStatus.READY_TO_DISPATCH) {
    throw new AppError(409, "Order must be ready to dispatch");
  }
  if (!input.carrier?.trim()) throw new AppError(400, "Carrier is required");
  const dispatchedAt = input.dispatchedAt ? new Date(input.dispatchedAt) : new Date();
  if (Number.isNaN(dispatchedAt.getTime())) throw new AppError(400, "Dispatch date is invalid");

  await prisma.$transaction(async (tx) => {
    await tx.dispatchRecord.create({
      data: {
        orderId,
        dispatchedAt,
        carrier: input.carrier.trim(),
        trackingReference: input.trackingReference ?? null,
        transportDetails: input.transportDetails ?? null,
        dispatchedById: actor.id,
        deliveryStatus: DispatchStatus.DISPATCHED,
      },
    });

    for (const line of order.lineItems) {
      if (line.fulfillmentType !== FulfillmentType.STOCK || num(line.reservedQuantity) <= 0) continue;
      await tx.$queryRaw`SELECT id FROM inventory_items WHERE "productId" = ${line.productId} FOR UPDATE`;
      const item = await tx.inventoryItem.findUnique({ where: { productId: line.productId } });
      if (!item) continue;
      const qty = num(line.reservedQuantity);
      await tx.inventoryItem.update({
        where: { productId: line.productId },
        data: {
          availableQty: money(Math.max(0, num(item.availableQty) - qty)),
          reservedQty: money(Math.max(0, num(item.reservedQty) - qty)),
        },
      });
    }

    await tx.order.update({
      where: { id: orderId },
      data: { status: OrderStatus.DISPATCHED, dispatchStatus: DispatchStatus.DISPATCHED },
    });
  });

  await safeNotify(async () => {
    await notifyUsers([order.createdById], "DISPATCH_UPDATE", "Order dispatched", `${order.orderNumber} was dispatched`, {
      entityType: "ORDER",
      entityId: order.id,
    });
    await notifyCustomerUsers(order.customerId, "DISPATCH_UPDATE", "Order dispatched", `${order.orderNumber} was dispatched`, {
      entityType: "ORDER",
      entityId: order.id,
    });
  });

  return getOrder(actor, orderId);
}

export async function updateDeliveryStatus(actor: Actor, orderId: string, deliveryStatus: DispatchStatus) {
  if (!OPS_ROLES.includes(actor.role)) throw new AppError(403, "Only Operations can update delivery status");
  const order = await assertOrderAccess(actor, orderId);
  const dispatch = order.dispatches[order.dispatches.length - 1];
  if (!dispatch) throw new AppError(409, "Dispatch the order before updating delivery status");

  const current = dispatch.deliveryStatus;
  const allowed =
    (current === DispatchStatus.DISPATCHED && deliveryStatus === DispatchStatus.IN_TRANSIT) ||
    (current === DispatchStatus.IN_TRANSIT && deliveryStatus === DispatchStatus.DELIVERED) ||
    (current === DispatchStatus.DISPATCHED && deliveryStatus === DispatchStatus.DELIVERED);
  if (!allowed) throw new AppError(409, "Delivery status must move from Dispatched to In Transit to Delivered");

  await prisma.$transaction(async (tx) => {
    await tx.dispatchRecord.update({
      where: { id: dispatch.id },
      data: {
        deliveryStatus,
        deliveredAt: deliveryStatus === DispatchStatus.DELIVERED ? new Date() : dispatch.deliveredAt,
      },
    });
    await tx.order.update({
      where: { id: orderId },
      data: {
        dispatchStatus: deliveryStatus,
        status: deliveryStatus === DispatchStatus.DELIVERED ? OrderStatus.DELIVERED : OrderStatus.DISPATCHED,
      },
    });
  });

  await safeNotify(async () => {
    await notifyUsers(
      [order.createdById],
      "DISPATCH_UPDATE",
      "Delivery update",
      `${order.orderNumber} is now ${deliveryStatus.replaceAll("_", " ").toLowerCase()}`,
      { entityType: "ORDER", entityId: order.id },
    );
    await notifyCustomerUsers(
      order.customerId,
      "DISPATCH_UPDATE",
      "Delivery update",
      `${order.orderNumber} is now ${deliveryStatus.replaceAll("_", " ").toLowerCase()}`,
      { entityType: "ORDER", entityId: order.id },
    );
  });

  return getOrder(actor, orderId);
}

export async function listInventory(actor: Actor) {
  if (
    actor.role !== Role.OPERATIONS_TEAM &&
    actor.role !== Role.SUPER_ADMIN &&
    actor.role !== Role.DIRECTOR_MANAGEMENT &&
    actor.role !== Role.SALES_HEAD &&
    actor.role !== Role.ACCOUNTS_TEAM
  ) {
    throw new AppError(403, "Stock availability is limited to operations and management");
  }
  const rows = await prisma.inventoryItem.findMany({
    include: { product: { select: { id: true, sku: true, name: true, unit: true } } },
    orderBy: { product: { name: "asc" } },
  });
  return rows.map((row) => ({
    id: row.id,
    productId: row.productId,
    product: row.product,
    availableQty: num(row.availableQty),
    reservedQty: num(row.reservedQty),
    freeQty: money(num(row.availableQty) - num(row.reservedQty)),
    updatedAt: row.updatedAt,
  }));
}

export async function setInventory(actor: Actor, productId: string, availableQty: number) {
  if (!OPS_ROLES.includes(actor.role)) throw new AppError(403, "Only Operations can update stock");
  if (availableQty < 0) throw new AppError(400, "Available quantity cannot be negative");
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw new AppError(404, "Product not found");
  const saved = await prisma.inventoryItem.upsert({
    where: { productId },
    update: { availableQty },
    create: { productId, availableQty, reservedQty: 0 },
  });
  return {
    id: saved.id,
    productId: saved.productId,
    availableQty: num(saved.availableQty),
    reservedQty: num(saved.reservedQty),
    freeQty: money(num(saved.availableQty) - num(saved.reservedQty)),
  };
}

export async function listProductionJobs(actor: Actor, status?: ProductionJobStatus) {
  if (!OPS_ROLES.includes(actor.role) && actor.role !== Role.DIRECTOR_MANAGEMENT && actor.role !== Role.SALES_HEAD) {
    throw new AppError(403, "Production jobs are limited to operations and management");
  }
  const jobs = await prisma.productionJob.findMany({
    where: status ? { status } : {},
    include: {
      order: { select: { id: true, orderNumber: true, status: true, customerName: true } },
      orderLineItem: { select: { id: true, productName: true, productSku: true, quantity: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return jobs.map((job) => ({
    id: job.id,
    jobNumber: job.jobNumber,
    status: job.status,
    quantity: num(job.quantity),
    notes: job.notes,
    startedAt: job.startedAt,
    completedAt: job.completedAt,
    order: job.order,
    line: {
      id: job.orderLineItem.id,
      productName: job.orderLineItem.productName,
      productSku: job.orderLineItem.productSku,
      quantity: num(job.orderLineItem.quantity),
    },
  }));
}

export async function updateProductionJob(
  actor: Actor,
  jobId: string,
  input: { status: ProductionJobStatus; notes?: string },
) {
  if (!OPS_ROLES.includes(actor.role)) throw new AppError(403, "Only Operations can update production jobs");
  const job = await prisma.productionJob.findUnique({ where: { id: jobId } });
  if (!job) throw new AppError(404, "Production job not found");

  const next = input.status;
  const valid =
    (job.status === ProductionJobStatus.QUEUED && next === ProductionJobStatus.IN_PROGRESS) ||
    (job.status === ProductionJobStatus.IN_PROGRESS && next === ProductionJobStatus.COMPLETED) ||
    (job.status === ProductionJobStatus.QUEUED && next === ProductionJobStatus.COMPLETED);
  if (!valid) throw new AppError(409, "Production jobs move from Queued to In Progress to Completed");

  await prisma.productionJob.update({
    where: { id: jobId },
    data: {
      status: next,
      notes: input.notes ?? job.notes,
      updatedById: actor.id,
      startedAt: next === ProductionJobStatus.IN_PROGRESS || next === ProductionJobStatus.COMPLETED ? job.startedAt ?? new Date() : job.startedAt,
      completedAt: next === ProductionJobStatus.COMPLETED ? new Date() : null,
    },
  });

  return listProductionJobs(actor).then((jobs) => jobs.find((item) => item.id === jobId));
}

async function loadInvoice(id: string) {
  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: { lines: true, payments: { orderBy: { createdAt: "asc" } }, order: { select: { id: true, orderNumber: true, customerId: true, customerAddress: true, customerTaxId: true } } },
  });
  if (!invoice) throw new AppError(404, "Invoice not found");
  return invoice;
}

async function assertInvoiceAccess(actor: Actor, id: string) {
  const invoice = await loadInvoice(id);
  if (actor.role === Role.CUSTOMER_DEALER && invoice.order.customerId !== actor.customerId) {
    throw new AppError(404, "Invoice not found");
  }
  if (actor.role === Role.SALES_EXECUTIVE || actor.role === Role.REGIONAL_SALES_MANAGER) {
    await assertOrderAccess(actor, invoice.orderId);
  }
  return invoice;
}

export async function listInvoices(actor: Actor, outstanding = false) {
  const where: Prisma.InvoiceWhereInput = {
    ...(outstanding ? { amountDue: { gt: 0 } } : {}),
    ...(actor.role === Role.CUSTOMER_DEALER ? { order: { customerId: actor.customerId ?? "__none__" } } : {}),
  };
  if (actor.role === Role.SALES_EXECUTIVE || actor.role === Role.REGIONAL_SALES_MANAGER) {
    where.order = { customer: await customerScope(actor) };
  }
  const rows = await prisma.invoice.findMany({
    where,
    include: { lines: true, payments: { orderBy: { createdAt: "asc" } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return rows.map((invoice) => serializeInvoice(invoice));
}

export async function getInvoice(actor: Actor, id: string) {
  return serializeInvoice(await assertInvoiceAccess(actor, id));
}

export async function generateInvoice(actor: Actor, orderId: string) {
  if (!INVOICE_ROLES.includes(actor.role)) throw new AppError(403, "You cannot generate invoices");
  const order = await assertOrderAccess(actor, orderId);
  if (
    order.status === OrderStatus.PENDING_PO_VERIFICATION ||
    order.status === OrderStatus.DRAFT ||
    order.status === OrderStatus.PO_VERIFIED ||
    order.status === OrderStatus.CANCELLED
  ) {
    throw new AppError(409, "Confirm the order before generating an invoice");
  }

  const existing = order.invoices[0];
  if (existing) return serializeInvoice(await loadInvoice(existing.id));

  const created = await prisma.invoice.create({
    data: {
      invoiceNumber: `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${suffix()}`,
      orderId: order.id,
      status: "ISSUED",
      paymentStatus: PaymentStatus.UNPAID,
      issueDate: new Date(),
      dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
      currency: order.currency,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      subtotal: order.subtotal,
      discountAmount: order.discountAmount,
      taxAmount: order.taxAmount,
      totalAmount: order.totalAmount,
      amountPaid: 0,
      amountDue: order.totalAmount,
      snapshot: {
        orderNumber: order.orderNumber,
        quotationNumber: order.quotationNumber,
        customerName: order.customerName,
        customerAddress: order.customerAddress,
        totalAmount: order.totalAmount.toString(),
        lines: order.lineItems.map((line) => ({
          productId: line.productId,
          productName: line.productName,
          productSku: line.productSku,
          quantity: line.quantity.toString(),
          unitPrice: line.unitPrice.toString(),
          discountPercent: line.discountPercent.toString(),
          lineTotal: line.lineTotal.toString(),
        })),
      },
      lines: {
        create: order.lineItems.map((line) => ({
          productId: line.productId,
          description: line.description,
          productName: line.productName,
          productSku: line.productSku,
          unit: line.unit,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          discountPercent: line.discountPercent,
          lineTotal: line.lineTotal,
        })),
      },
    },
  });

  if (money(num(created.totalAmount)) !== money(num(order.totalAmount))) {
    throw new AppError(500, "Invoice total must match the order total");
  }

  return generateInvoicePdf(actor, created.id);
}

export async function generateInvoicePdf(actor: Actor, invoiceId: string) {
  const invoice = await assertInvoiceAccess(actor, invoiceId);
  const buffer = await buildInvoicePdf({
    invoiceNumber: invoice.invoiceNumber,
    orderNumber: invoice.orderNumber ?? invoice.order.orderNumber,
    issuedAt: invoice.issueDate ?? invoice.createdAt,
    dueDate: invoice.dueDate,
    currency: invoice.currency,
    customerName: invoice.customerName ?? "Customer",
    customerAddress: invoice.order.customerAddress,
    customerTaxId: invoice.order.customerTaxId,
    subtotal: num(invoice.subtotal),
    discountAmount: num(invoice.discountAmount),
    taxAmount: num(invoice.taxAmount),
    totalAmount: num(invoice.totalAmount),
    amountPaid: num(invoice.amountPaid),
    amountDue: num(invoice.amountDue),
    paymentStatus: invoice.paymentStatus,
    lines: invoice.lines.map((line) => ({
      name: line.productName ?? line.description,
      sku: line.productSku ?? "",
      quantity: num(line.quantity),
      unit: line.unit ?? "",
      unitPrice: num(line.unitPrice),
      discountPercent: num(line.discountPercent),
      lineTotal: num(line.lineTotal),
    })),
  });

  const stored = await storeFile({
    folder: "invoices",
    originalName: `${invoice.invoiceNumber}.pdf`,
    mimeType: "application/pdf",
    body: buffer,
  });
  await prisma.storedFile.create({
    data: {
      storageKey: stored.key,
      url: stored.url,
      bucket: stored.bucket,
      mimeType: "application/pdf",
      sizeBytes: buffer.length,
      uploadedById: actor.id,
    },
  });
  await prisma.invoice.update({
    where: { id: invoiceId },
    data: { pdfUrl: stored.url, pdfStorageKey: stored.key, pdfGeneratedAt: new Date() },
  });
  return serializeInvoice(await loadInvoice(invoiceId));
}

export async function recordPayment(
  actor: Actor,
  invoiceId: string,
  input: { amount: number; method: PaymentMethod; reference?: string; paidAt?: string; notes?: string },
) {
  if (!PAYMENT_ROLES.includes(actor.role)) {
    throw new AppError(403, "Only Accounts or Director can record a payment");
  }
  const invoice = await assertInvoiceAccess(actor, invoiceId);
  const amount = money(input.amount);
  if (!(amount > 0)) throw new AppError(400, "Payment amount must be greater than zero");
  if (amount - num(invoice.amountDue) > 0.001) throw new AppError(409, "Payment exceeds the outstanding balance");

  const paidAt = input.paidAt ? new Date(input.paidAt) : new Date();
  if (Number.isNaN(paidAt.getTime())) throw new AppError(400, "Payment date is invalid");

  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM invoices WHERE id = ${invoiceId} FOR UPDATE`;
    const locked = await tx.invoice.findUnique({ where: { id: invoiceId } });
    if (!locked) throw new AppError(404, "Invoice not found");
    if (amount - num(locked.amountDue) > 0.001) throw new AppError(409, "Payment exceeds the outstanding balance");
    const amountPaid = money(num(locked.amountPaid) + amount);
    const amountDue = money(Math.max(0, num(locked.totalAmount) - amountPaid));
    const paymentStatus =
      amountDue <= 0 ? PaymentStatus.PAID : amountPaid > 0 ? PaymentStatus.PARTIALLY_PAID : PaymentStatus.UNPAID;
    await tx.paymentRecord.create({
      data: {
        invoiceId,
        amount,
        method: input.method,
        status: PaymentRecordStatus.COMPLETED,
        reference: input.reference ?? null,
        paidAt,
        recordedById: actor.id,
        notes: input.notes ?? null,
      },
    });
    await tx.invoice.update({
      where: { id: invoiceId },
      data: {
        amountPaid,
        amountDue,
        paymentStatus,
        status: paymentStatus === PaymentStatus.PAID ? "PAID" : "PARTIALLY_PAID",
      },
    });
    await tx.order.update({
      where: { id: invoice.orderId },
      data: { paymentStatus },
    });
  });

  await safeNotify(async () => {
    await notifyRoles(
      ["ACCOUNTS_TEAM", "DIRECTOR_MANAGEMENT", "SUPER_ADMIN"],
      "PAYMENT_RECORDED",
      "Payment recorded",
      `${invoice.invoiceNumber} received a payment of ${amount.toFixed(2)}`,
      { entityType: "INVOICE", entityId: invoiceId },
    );
    const order = await prisma.order.findUnique({ where: { id: invoice.orderId }, select: { customerId: true } });
    if (order) {
      await notifyCustomerUsers(
        order.customerId,
        "PAYMENT_RECORDED",
        "Payment recorded",
        `${invoice.invoiceNumber} received a payment`,
        { entityType: "INVOICE", entityId: invoiceId },
      );
    }
  });

  return serializeInvoice(await loadInvoice(invoiceId));
}
