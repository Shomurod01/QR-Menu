/**
 * Demo data: an Uzbek restaurant with two zones, 12 tables, staff accounts, a trilingual menu,
 * 14 days of sales history (so the reports are not empty) and a few live tables.
 *
 *   pnpm db:seed               – full demo
 *   SEED_HISTORY=false pnpm db:seed – without history
 */
import { PrismaClient, type OrderStatus, type PaymentMethod } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { randomBytes, randomInt } from 'node:crypto';

const prisma = new PrismaClient();
const MIN = 60_000;

const code = (len = 10) => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: len }, () => alphabet[randomInt(alphabet.length)]).join('');
};
const token = () => randomBytes(24).toString('base64url');
const pick = <T>(xs: readonly T[]): T => xs[randomInt(xs.length)]!;

type L = { uz: string; ru: string; en: string };
const t = (uz: string, ru: string, en: string): L => ({ uz, ru, en });

interface SeedItem {
  name: L;
  description: L;
  ingredients: L;
  price: number;
  portion: string;
  prepMinutes: number;
  tags?: string[];
  available?: boolean;
  emoji?: string;
}

/** 3D illustration per dish (bundled in apps/web/public/art) until real photos are uploaded. */
const EMOJI: Record<string, string> = {
  'Achchiq-chuchuk': '🍅',
  'Toshkent salati': '🥗',
  'Grek salati': '🫒',
  Mastava: '🍲',
  "Sho'rva": '🥣',
  Chuchvara: '🫕',
  'Toshkent oshi': '🍛',
  "Lag'mon": '🍜',
  Manti: '🥟',
  Dimlama: '🥘',
  "Qo'y go'shti shashlik": '🍢',
  'Jigar shashlik': '🍖',
  'Tovuq qanoti': '🍗',
  "Ko'k choy": '🍵',
  Kola: '🥤',
  Kompot: '🧃',
  Ayron: '🥛',
  'Chak-chak': '🍯',
  Medovik: '🍰',
  Muzqaymoq: '🍨',
};

const MENU: { name: L; icon: string; targetMinutes: number; items: SeedItem[] }[] = [
  {
    name: t('Salatlar', 'Салаты', 'Salads'),
    icon: '🥗',
    targetMinutes: 10,
    items: [
      {
        name: t('Achchiq-chuchuk', 'Аччик-чучук', 'Achichuk salad'),
        description: t(
          "Yangi pomidor va piyozdan klassik o'zbek salati",
          'Классический узбекский салат из свежих помидоров и лука',
          'Classic Uzbek tomato and onion salad',
        ),
        ingredients: t(
          'Pomidor, piyoz, rayhon, qalampir',
          'Помидоры, лук, базилик, перец',
          'Tomato, onion, basil, chili',
        ),
        price: 24_000,
        portion: '250 g',
        prepMinutes: 5,
        tags: ['vegan'],
      },
      {
        name: t('Toshkent salati', 'Салат «Ташкент»', 'Tashkent salad'),
        description: t(
          "Mol go'shti, turp va qovurilgan piyoz",
          'Говядина, редька и жареный лук',
          'Beef, radish and crispy onion',
        ),
        ingredients: t(
          "Mol go'shti, turp, piyoz, tuxum, mayonez",
          'Говядина, редька, лук, яйцо, майонез',
          'Beef, radish, onion, egg, mayonnaise',
        ),
        price: 32_000,
        portion: '280 g',
        prepMinutes: 7,
      },
      {
        name: t('Grek salati', 'Греческий салат', 'Greek salad'),
        description: t(
          'Brinza, zaytun va yangi sabzavotlar',
          'Брынза, оливки и свежие овощи',
          'Feta, olives and fresh vegetables',
        ),
        ingredients: t(
          'Bodring, pomidor, brinza, zaytun, zaytun moyi',
          'Огурцы, помидоры, брынза, оливки, оливковое масло',
          'Cucumber, tomato, feta, olives, olive oil',
        ),
        price: 35_000,
        portion: '300 g',
        prepMinutes: 7,
        tags: ['vegetarian'],
      },
    ],
  },
  {
    name: t('Birinchi taomlar', 'Первые блюда', 'Soups'),
    icon: '🍲',
    targetMinutes: 15,
    items: [
      {
        name: t('Mastava', 'Мастава', 'Mastava'),
        description: t(
          "Guruchli quyuq sho'rva, qatiq bilan",
          'Густой рисовый суп с катыком',
          'Hearty rice soup served with yogurt',
        ),
        ingredients: t(
          "Mol go'shti, guruch, sabzi, kartoshka, qatiq",
          'Говядина, рис, морковь, картофель, катык',
          'Beef, rice, carrot, potato, yogurt',
        ),
        price: 32_000,
        portion: '400 ml',
        prepMinutes: 8,
      },
      {
        name: t("Sho'rva", 'Шурпа', 'Shurpa'),
        description: t(
          "Qo'y go'shtidan tiniq sho'rva",
          'Прозрачный суп из баранины',
          'Clear lamb broth with vegetables',
        ),
        ingredients: t(
          "Qo'y go'shti, kartoshka, sabzi, no'xat",
          'Баранина, картофель, морковь, нут',
          'Lamb, potato, carrot, chickpeas',
        ),
        price: 38_000,
        portion: '450 ml',
        prepMinutes: 8,
      },
      {
        name: t('Chuchvara', 'Чучвара', 'Chuchvara dumplings'),
        description: t(
          "Mayda chuchvara, sho'rva bilan",
          'Маленькие пельмени в бульоне',
          'Small dumplings in broth',
        ),
        ingredients: t(
          "Mol go'shti, xamir, piyoz, ko'katlar",
          'Говядина, тесто, лук, зелень',
          'Beef, dough, onion, herbs',
        ),
        price: 34_000,
        portion: '350 g',
        prepMinutes: 12,
      },
    ],
  },
  {
    name: t('Ikkinchi taomlar', 'Вторые блюда', 'Main courses'),
    icon: '🍛',
    targetMinutes: 20,
    items: [
      {
        name: t('Toshkent oshi', 'Ташкентский плов', 'Tashkent plov'),
        description: t(
          "Qozonda tayyorlangan an'anaviy osh, qazi bilan",
          'Традиционный плов из казана с кази',
          'Traditional cauldron plov with horse sausage',
        ),
        ingredients: t(
          "Devzira guruch, mol go'shti, sariq sabzi, qazi, no'xat",
          'Рис девзира, говядина, жёлтая морковь, кази, нут',
          'Devzira rice, beef, yellow carrot, kazy, chickpeas',
        ),
        price: 45_000,
        portion: '350 g',
        prepMinutes: 5,
        tags: ['bestseller'],
      },
      {
        name: t("Lag'mon", 'Лагман', 'Lagman'),
        description: t(
          "Qo'lda cho'zilgan lag'mon, sabzavotli sous bilan",
          'Ручной лагман с овощным соусом',
          'Hand-pulled noodles with vegetable sauce',
        ),
        ingredients: t(
          "Xamir, mol go'shti, bulg'or qalampiri, pomidor, sarimsoq",
          'Тесто, говядина, болгарский перец, помидоры, чеснок',
          'Noodles, beef, bell pepper, tomato, garlic',
        ),
        price: 38_000,
        portion: '400 g',
        prepMinutes: 12,
        tags: ['spicy'],
      },
      {
        name: t('Manti', 'Манты', 'Manti'),
        description: t(
          "Bug'da pishirilgan manti, qatiq bilan (5 dona)",
          'Манты на пару с катыком (5 шт)',
          'Steamed dumplings with yogurt (5 pcs)',
        ),
        ingredients: t(
          "Qo'y go'shti, piyoz, dumba, xamir",
          'Баранина, лук, курдюк, тесто',
          'Lamb, onion, tail fat, dough',
        ),
        price: 36_000,
        portion: '5 dona',
        prepMinutes: 25,
      },
      {
        name: t('Dimlama', 'Димлама', 'Dimlama stew'),
        description: t(
          "Sabzavotli go'sht dimlamasi",
          'Тушёное мясо с овощами',
          'Slow-braised meat and vegetables',
        ),
        ingredients: t(
          "Mol go'shti, karam, kartoshka, sabzi, pomidor",
          'Говядина, капуста, картофель, морковь, помидор',
          'Beef, cabbage, potato, carrot, tomato',
        ),
        price: 42_000,
        portion: '450 g',
        prepMinutes: 15,
        available: false,
      },
    ],
  },
  {
    name: t('Shashlik', 'Шашлык', 'Kebabs'),
    icon: '🍢',
    targetMinutes: 25,
    items: [
      {
        name: t("Qo'y go'shti shashlik", 'Шашлык из баранины', 'Lamb shashlik'),
        description: t(
          "Ko'mirda pishirilgan yumshoq qo'y go'shti (laganda 3 six)",
          'Нежная баранина на углях (3 шампура)',
          'Charcoal-grilled lamb (3 skewers)',
        ),
        ingredients: t(
          "Qo'y go'shti, piyoz, zira, ziravorlar",
          'Баранина, лук, зира, специи',
          'Lamb, onion, cumin, spices',
        ),
        price: 55_000,
        portion: '3 six',
        prepMinutes: 18,
        tags: ['bestseller'],
      },
      {
        name: t('Jigar shashlik', 'Шашлык из печени', 'Liver kebab'),
        description: t(
          'Dumbali jigar shashlik',
          'Печень с курдюком на углях',
          'Liver and tail-fat skewers',
        ),
        ingredients: t(
          "Qo'y jigari, dumba, piyoz",
          'Печень, курдюк, лук',
          'Lamb liver, tail fat, onion',
        ),
        price: 18_000,
        portion: '1 six',
        prepMinutes: 15,
      },
      {
        name: t('Tovuq qanoti', 'Куриные крылышки', 'Chicken wings'),
        description: t(
          'Marinadlangan tovuq qanotlari, grilda',
          'Маринованные крылышки на гриле',
          'Marinated grilled chicken wings',
        ),
        ingredients: t(
          'Tovuq qanoti, sarimsoq, paprika, asal',
          'Куриные крылья, чеснок, паприка, мёд',
          'Chicken wings, garlic, paprika, honey',
        ),
        price: 40_000,
        portion: '6 dona',
        prepMinutes: 18,
      },
    ],
  },
  {
    name: t('Ichimliklar', 'Напитки', 'Drinks'),
    icon: '🍵',
    targetMinutes: 5,
    items: [
      {
        name: t("Ko'k choy", 'Зелёный чай', 'Green tea'),
        description: t('Choynakda, limon bilan', 'В чайнике, с лимоном', 'A pot of tea with lemon'),
        ingredients: t("Ko'k choy, limon", 'Зелёный чай, лимон', 'Green tea, lemon'),
        price: 8_000,
        portion: '0.7 L',
        prepMinutes: 2,
      },
      {
        name: t('Kola', 'Кола', 'Cola'),
        description: t(
          'Sovuq gazli ichimlik',
          'Охлаждённый газированный напиток',
          'Chilled soft drink',
        ),
        ingredients: t('', '', ''),
        price: 10_000,
        portion: '0.5 L',
        prepMinutes: 1,
      },
      {
        name: t('Kompot', 'Компот', 'Fruit compote'),
        description: t(
          'Uyda tayyorlangan mevali kompot',
          'Домашний фруктовый компот',
          'Homemade fruit drink',
        ),
        ingredients: t("Olma, o'rik, olcha", 'Яблоко, абрикос, вишня', 'Apple, apricot, cherry'),
        price: 12_000,
        portion: '1 L',
        prepMinutes: 1,
      },
      {
        name: t('Ayron', 'Айран', 'Ayran'),
        description: t(
          "Sovuq qatiqli ichimlik, ko'katlar bilan",
          'Холодный кисломолочный напиток с зеленью',
          'Chilled yogurt drink with herbs',
        ),
        ingredients: t(
          "Qatiq, suv, tuz, ko'kat",
          'Катык, вода, соль, зелень',
          'Yogurt, water, salt, herbs',
        ),
        price: 9_000,
        portion: '0.4 L',
        prepMinutes: 2,
      },
    ],
  },
  {
    name: t('Shirinliklar', 'Десерты', 'Desserts'),
    icon: '🍰',
    targetMinutes: 10,
    items: [
      {
        name: t('Chak-chak', 'Чак-чак', 'Chak-chak'),
        description: t(
          'Asalli milliy shirinlik',
          'Национальная сладость с мёдом',
          'Honey-glazed fried dough',
        ),
        ingredients: t(
          "Un, tuxum, asal, yong'oq",
          'Мука, яйца, мёд, орехи',
          'Flour, eggs, honey, nuts',
        ),
        price: 22_000,
        portion: '150 g',
        prepMinutes: 2,
      },
      {
        name: t('Medovik', 'Медовик', 'Honey cake'),
        description: t(
          'Uy usulidagi asalli tort',
          'Домашний медовый торт',
          'Homemade layered honey cake',
        ),
        ingredients: t(
          "Un, asal, qaymoq, sariyog'",
          'Мука, мёд, сметана, сливочное масло',
          'Flour, honey, sour cream, butter',
        ),
        price: 26_000,
        portion: '140 g',
        prepMinutes: 2,
      },
      {
        name: t('Muzqaymoq', 'Мороженое', 'Ice cream'),
        description: t(
          'Uch shar: vanil, shokolad, pista',
          'Три шарика: ваниль, шоколад, фисташка',
          'Three scoops: vanilla, chocolate, pistachio',
        ),
        ingredients: t('Sut, qaymoq, shakar', 'Молоко, сливки, сахар', 'Milk, cream, sugar'),
        price: 20_000,
        portion: '3 shar',
        prepMinutes: 2,
        tags: ['vegetarian'],
      },
    ],
  },
];

async function reset() {
  await prisma.$transaction([
    prisma.payment.deleteMany(),
    prisma.orderItemGuest.deleteMany(),
    prisma.serviceCall.deleteMany(),
    prisma.preOrder.deleteMany(),
    prisma.orderItem.deleteMany(),
    prisma.order.deleteMany(),
    prisma.sessionGuest.deleteMany(),
    prisma.tableSession.deleteMany(),
    prisma.table.deleteMany(),
    prisma.zone.deleteMany(),
    prisma.menuItem.deleteMany(),
    prisma.category.deleteMany(),
    prisma.shift.deleteMany(),
    prisma.user.deleteMany(),
    prisma.settings.deleteMany(),
  ]);
}

async function main() {
  await reset();

  await prisma.settings.create({
    data: {
      id: 1,
      restaurantName: 'Choyxona Navro‘z',
      currency: "so'm",
      serviceChargePercent: 10,
      orderGuardMode: 'WAITER_CONFIRMS',
      latePercent: 150,
      publicBaseUrl: process.env.PUBLIC_BASE_URL ?? 'http://localhost:5173',
    },
  });

  const hash = (p: string) => bcrypt.hash(p, 10);
  await prisma.user.create({
    data: { name: 'Admin', username: 'admin', passwordHash: await hash('1111'), role: 'ADMIN' },
  });
  const waiters = await Promise.all(
    (
      [
        ['Ali', '2222'],
        ['Vali', '3333'],
        ['Sardor', '4444'],
      ] as const
    ).map(async ([name, pin]) =>
      prisma.user.create({
        data: {
          name,
          username: name.toLowerCase(),
          passwordHash: await hash(pin),
          role: 'WAITER',
          phone: '+998 90 000 00 00',
        },
      }),
    ),
  );
  await prisma.user.create({
    data: {
      name: 'Oshpaz',
      username: 'kitchen',
      passwordHash: await hash('5555'),
      role: 'KITCHEN',
    },
  });
  for (const w of waiters) await prisma.shift.create({ data: { userId: w.id } });

  const inside = await prisma.zone.create({ data: { name: 'Ichki zal', sortOrder: 0 } });
  const terrace = await prisma.zone.create({ data: { name: 'Terrasa', sortOrder: 1 } });
  const tables = [];
  for (let n = 1; n <= 12; n++) {
    tables.push(
      await prisma.table.create({
        data: {
          number: n,
          seats: n % 3 === 0 ? 6 : 4,
          code: code(),
          zoneId: n <= 8 ? inside.id : terrace.id,
          waiterId: waiters[Math.floor((n - 1) / 4)]!.id,
        },
      }),
    );
  }

  const menuItems = [];
  for (const [ci, c] of MENU.entries()) {
    const category = await prisma.category.create({
      data: { name: c.name, icon: c.icon, targetMinutes: c.targetMinutes, sortOrder: ci },
    });
    for (const [ii, item] of c.items.entries()) {
      menuItems.push({
        ...(await prisma.menuItem.create({
          data: {
            categoryId: category.id,
            name: item.name,
            description: item.description,
            ingredients: item.ingredients,
            price: item.price,
            portion: item.portion,
            prepMinutes: item.prepMinutes,
            tags: item.tags ?? [],
            emoji: item.emoji ?? EMOJI[item.name.uz] ?? null,
            available: item.available ?? true,
            sortOrder: ii,
          },
        })),
        targetMinutes: c.targetMinutes,
      });
    }
  }
  const orderable = menuItems.filter((m) => m.available);
  // Popular dishes are ordered more often so the "top sellers" report looks realistic.
  const weighted = orderable.flatMap((m) =>
    Array(m.tags.includes('bestseller') ? 6 : m.price < 15_000 ? 4 : 2).fill(m),
  ) as typeof orderable;

  const randomLines = (count: number) =>
    Array.from({ length: count }, () => {
      const m = pick(weighted);
      return {
        menuItemId: m.id,
        name: m.name ?? {},
        unitPrice: m.price,
        quantity: randomInt(1, 3),
        targetMinutes: m.targetMinutes,
      };
    });

  // ── History: 14 days of closed tables
  if (process.env.SEED_HISTORY !== 'false') {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let day = 13; day >= 0; day--) {
      const base = today.getTime() - day * 24 * 60 * MIN;
      const sessionsToday = day === 0 ? 10 : randomInt(18, 34);
      for (let s = 0; s < sessionsToday; s++) {
        const hour = pick([11, 12, 12, 13, 13, 13, 14, 18, 19, 19, 19, 20, 20, 21]);
        const openedAt = new Date(base + hour * 60 * MIN + randomInt(0, 50) * MIN);
        if (openedAt.getTime() > Date.now() - 90 * MIN) continue;
        const table = pick(tables);
        const waiterId = table.waiterId!;
        const guestCount = randomInt(1, 5);

        const session = await prisma.tableSession.create({
          data: {
            tableId: table.id,
            guestToken: token(),
            serviceChargePercent: 10,
            openedAt,
            waiterId,
          },
        });
        const guests = await Promise.all(
          Array.from({ length: guestCount }, (_, i) =>
            prisma.sessionGuest.create({
              data: { sessionId: session.id, label: `Mehmon ${i + 1}`, position: i + 1 },
            }),
          ),
        );

        let subtotal = 0;
        const rounds = randomInt(1, 3);
        let cursor = openedAt.getTime() + randomInt(2, 8) * MIN;
        for (let r = 0; r < rounds; r++) {
          const lines = randomLines(randomInt(1, 4));
          const target = Math.max(...lines.map((l) => l.targetMinutes));
          const createdAt = new Date(cursor);
          const acceptedAt = new Date(cursor + randomInt(1, 3) * MIN);
          const readyAt = new Date(
            acceptedAt.getTime() + Math.round(target * (0.5 + Math.random() * 0.8)) * MIN,
          );
          const deliveredAt = new Date(readyAt.getTime() + randomInt(1, 6) * MIN);
          const cancelled = Math.random() < 0.03;
          await prisma.order.create({
            data: {
              sessionId: session.id,
              tableId: table.id,
              waiterId,
              status: (cancelled ? 'CANCELLED' : 'PAID') as OrderStatus,
              source: Math.random() < 0.85 ? 'GUEST' : 'WAITER',
              targetMinutes: target,
              createdAt,
              acceptedAt,
              preparingAt: acceptedAt,
              readyAt: cancelled ? null : readyAt,
              deliveredAt: cancelled ? null : deliveredAt,
              paidAt: cancelled ? null : new Date(deliveredAt.getTime() + 30 * MIN),
              cancelledAt: cancelled ? acceptedAt : null,
              cancelReason: cancelled ? 'Mijoz bekor qildi' : null,
              items: {
                create: lines.map(({ targetMinutes: _t, ...l }) => ({
                  ...l,
                  guests: { create: [{ guestId: pick(guests).id }] },
                })),
              },
            },
          });
          if (!cancelled) subtotal += lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
          cursor = deliveredAt.getTime() + randomInt(10, 25) * MIN;
        }

        const serviceCharge = Math.round(subtotal * 0.1);
        const closedAt = new Date(cursor);
        await prisma.tableSession.update({
          where: { id: session.id },
          data: {
            status: 'CLOSED',
            closedAt,
            closedById: waiterId,
            subtotal,
            serviceCharge,
            total: subtotal + serviceCharge,
          },
        });
        if (subtotal > 0) {
          await prisma.payment.create({
            data: {
              sessionId: session.id,
              method: pick<PaymentMethod>(['CASH', 'CASH', 'CARD', 'CARD', 'CARD', 'ONLINE']),
              amount: subtotal + serviceCharge,
              createdAt: closedAt,
            },
          });
        }
      }
    }
  }

  // ── Live floor: a few tables in different states
  const now = Date.now();
  const live: {
    table: number;
    minutesAgo: number;
    status: OrderStatus;
    call?: 'WAITER' | 'BILL';
  }[] = [
    { table: 2, minutesAgo: 6, status: 'PREPARING' },
    { table: 3, minutesAgo: 14, status: 'NEW' },
    { table: 4, minutesAgo: 34, status: 'PREPARING' },
    { table: 5, minutesAgo: 3, status: 'ACCEPTED', call: 'WAITER' },
    { table: 6, minutesAgo: 24, status: 'READY' },
    { table: 8, minutesAgo: 11, status: 'DELIVERED', call: 'BILL' },
    { table: 10, minutesAgo: 8, status: 'ACCEPTED' },
  ];
  for (const l of live) {
    const table = tables[l.table - 1]!;
    const openedAt = new Date(now - (l.minutesAgo + 5) * MIN);
    const session = await prisma.tableSession.create({
      data: {
        tableId: table.id,
        guestToken: token(),
        serviceChargePercent: 10,
        openedAt,
        waiterId: table.waiterId,
        status: l.call === 'BILL' ? 'BILL_REQUESTED' : 'OPEN',
      },
    });
    const lines = randomLines(randomInt(2, 4));
    const createdAt = new Date(now - l.minutesAgo * MIN);
    const stamp = (after: OrderStatus[]) =>
      after.includes(l.status) ? new Date(createdAt.getTime() + 2 * MIN) : null;
    await prisma.order.create({
      data: {
        sessionId: session.id,
        tableId: table.id,
        waiterId: table.waiterId,
        status: l.status,
        targetMinutes: Math.max(...lines.map((x) => x.targetMinutes)),
        alertLevel: 'ON_TIME',
        createdAt,
        acceptedAt: stamp(['ACCEPTED', 'PREPARING', 'READY', 'DELIVERED']),
        preparingAt: stamp(['PREPARING', 'READY', 'DELIVERED']),
        readyAt: stamp(['READY', 'DELIVERED']),
        deliveredAt: stamp(['DELIVERED']),
        items: { create: lines.map(({ targetMinutes: _t, ...x }) => x) },
      },
    });
    if (l.call) {
      await prisma.serviceCall.create({
        data: {
          sessionId: session.id,
          tableId: table.id,
          type: l.call,
          createdAt: new Date(now - 2 * MIN),
        },
      });
    }
  }

  const base = process.env.PUBLIC_BASE_URL ?? 'http://localhost:5173';
  console.log('\n✔ Seed complete\n');
  console.log('Staff sign-in at /staff (name / PIN):');
  console.log('  Admin  / 1111 → /admin');
  console.log('  Ali    / 2222 → /waiter  (tables 1–4)');
  console.log('  Vali   / 3333 → /waiter  (tables 5–8)');
  console.log('  Sardor / 4444 → /waiter  (tables 9–12)');
  console.log('  Oshpaz / 5555 → /kitchen\n');
  console.log('Guest QR links:');
  for (const tb of tables.slice(0, 12))
    console.log(`  Table ${String(tb.number).padStart(2)}: ${base}/t/${tb.code}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
