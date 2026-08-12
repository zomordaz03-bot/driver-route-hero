import type { AppNotification, Driver, Order, Wallet } from "../types";

const CAIRO = { lat: 30.0444, lng: 31.2357 };

function offset(i: number, scale = 0.01) {
  return { lat: CAIRO.lat + i * scale, lng: CAIRO.lng + i * scale * 0.8 };
}

export function makeDriver(): Driver {
  return {
    id: "drv_1001",
    fullName: "أحمد سيد",
    phone: "01000000001",
    city: "القاهرة",
    vehicle: "دراجة نارية",
    plateNumber: "ط ن ٤٢٧",
    avatarUrl: null,
    rating: 4.87,
    acceptanceRate: 0.94,
    joinedAt: "2025-02-11T09:00:00.000Z",
    availability: "offline",
    documentsVerified: true,
  };
}

const STORES = [
  { name: "مطعم البركة", address: "شارع التسعين الشمالي، التجمع الخامس" },
  { name: "كشري أبو طارق", address: "شارع الشواربي، وسط البلد" },
  { name: "بيتزا روما", address: "شارع مصدق، الدقي" },
  { name: "سوبر ماركت الأمانة", address: "شارع جسر السويس، مصر الجديدة" },
  { name: "صيدلية النهضة", address: "شارع الهرم، الجيزة" },
  { name: "بربكيو ناشيونال", address: "زهراء المعادي" },
];

const CUSTOMERS = [
  { name: "منى خالد", address: "٢٢ شارع مكرم عبيد، مدينة نصر" },
  { name: "كريم فؤاد", address: "٧ شارع النزهة، مصر الجديدة" },
  { name: "سارة عادل", address: "١٥ شارع البحر الأعظم، الجيزة" },
  { name: "محمود عابد", address: "٤٠ شارع التسعين، التجمع" },
  { name: "هدى سمير", address: "٩ شارع ٩، المعادي" },
  { name: "طارق ياسر", address: "٣٣ شارع الثورة، الدقي" },
];

function makeOrder(i: number, status: Order["status"], createdAt: string): Order {
  const store = STORES[i % STORES.length]!;
  const customer = CUSTOMERS[i % CUSTOMERS.length]!;
  const items = [
    { id: `it_${i}_1`, name: "وجبة رئيسية", qty: 1 + (i % 2), price: 95 + i * 3 },
    { id: `it_${i}_2`, name: "مشروب غازي", qty: 2, price: 20 },
    { id: `it_${i}_3`, name: "سلطة", qty: 1, price: 30 },
  ].slice(0, 2 + (i % 2));
  const subtotal = items.reduce((s, it) => s + it.price * it.qty, 0);
  const deliveryFee = 25 + (i % 3) * 5;
  return {
    id: `ord_${1000 + i}`,
    code: `#${9200 + i}`,
    status,
    createdAt,
    store: {
      name: store.name,
      phone: "0223456789",
      address: store.address,
      location: offset(i % 5, 0.008),
      note: "الطلب جاهز خلال 5 دقائق",
    },
    customer: {
      name: customer.name,
      phone: "0101234567",
      address: customer.address,
      location: offset((i % 5) + 2, 0.012),
      note: i % 3 === 0 ? "الدور الثالث، الشقة ٦" : undefined,
    },
    items,
    subtotal,
    deliveryFee,
    total: subtotal + deliveryFee,
    driverPayout: deliveryFee + 8 + (i % 4) * 2,
    paymentMethod: i % 3 === 0 ? "card" : "cash",
    distanceKm: Number((1.8 + (i % 6) * 0.7).toFixed(1)),
    etaMinutes: 12 + (i % 5) * 4,
    statusHistory: [{ status, at: createdAt }],
  };
}

function hoursAgo(h: number) {
  return new Date(Date.parse("2026-08-12T09:00:00.000Z") - h * 3600_000).toISOString();
}

export function makeAvailableOrders(): Order[] {
  return Array.from({ length: 14 }, (_, i) => makeOrder(i, "pending", hoursAgo(i * 0.1)));
}

export function makeHistoryOrders(): Order[] {
  return Array.from({ length: 23 }, (_, i) =>
    makeOrder(i + 40, i % 9 === 0 ? "cancelled" : "delivered", hoursAgo(6 + i * 3)),
  );
}

export function makeWallet(): Wallet {
  return {
    balance: 1840.5,
    cashInHand: 620,
    transactions: Array.from({ length: 12 }, (_, i) => ({
      id: `tx_${i}`,
      type: (["delivery", "cash_collected", "bonus", "payout"] as const)[i % 4]!,
      amount: [42, -180, 75, -500][i % 4]!,
      createdAt: hoursAgo(i * 7),
      description: ["عائد توصيل طلب", "تحصيل نقدي", "حافز ساعات الذروة", "تحويل بنكي"][i % 4]!,
    })),
  };
}

export function makeNotifications(): AppNotification[] {
  return Array.from({ length: 16 }, (_, i) => ({
    id: `ntf_${i}`,
    title: ["طلب جديد قريب منك", "تم تحويل أرباحك", "تحديث في سياسة التوصيل", "حافز جديد متاح"][
      i % 4
    ]!,
    body: [
      "يوجد طلب على بعد 1.2 كم من موقعك الحالي.",
      "تم تحويل مبلغ 500 ج.م إلى حسابك البنكي.",
      "برجاء مراجعة تحديثات سياسة التسليم الجديدة.",
      "أكمل 10 طلبات اليوم واحصل على 100 ج.م إضافية.",
    ][i % 4]!,
    createdAt: hoursAgo(i * 4),
    read: i > 3,
    type: (["order", "payout", "system", "order"] as const)[i % 4]!,
    deepLink: i % 4 === 0 ? "/orders/available" : undefined,
  }));
}
