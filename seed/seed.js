/* Seeds restaurants, menus, owner logins and test bKash/Nagad transactions.
 * Run:  npm run seed      (WARNING: wipes existing Less Rush data first)
 */
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { connectDB } = require('../src/config/db');
const Booking = require('../src/models/Booking');
const GatewayIncomingLog = require('../src/models/GatewayIncomingLog');
const MenuItem = require('../src/models/MenuItem');
const OwnerUser = require('../src/models/OwnerUser');
const PaymentTransaction = require('../src/models/PaymentTransaction');
const Restaurant = require('../src/models/Restaurant');
const { addDays, todayInDhaka } = require('../src/utils/helpers');

const restaurants = [
  {
    name: 'Kacchi Bhai',
    address: 'House 12, Road 11, Banani, Dhaka 1213',
    phone: '01711000001',
    advancePercentage: 30,
    bkashNumber: '01711000011',
    nagadNumber: '01711000012',
    timeSlots: ['12:30', '13:30', '14:30', '19:00', '20:00', '21:00'],
    owner: { username: 'kacchibhai_owner', password: 'Owner@123' },
    menu: [
      { name: 'Basmati Kacchi (Full)', category: 'Biryani', price: 450 },
      { name: 'Basmati Kacchi (Half)', category: 'Biryani', price: 280 },
      { name: 'Morog Polao', category: 'Biryani', price: 320 },
      { name: 'Jali Kabab', category: 'Sides', price: 90 },
      { name: 'Chicken Roast', category: 'Sides', price: 180 },
      { name: 'Borhani', category: 'Drinks', price: 70 },
      { name: 'Firni', category: 'Dessert', price: 80 },
      { name: 'Mutton Rezala', category: 'Curry', price: 380, isAvailable: false },
    ],
  },
  {
    name: 'Sultan’s Dine',
    address: 'Plot 4, Satmasjid Road, Dhanmondi, Dhaka 1209',
    phone: '01811000002',
    advancePercentage: 40,
    bkashNumber: '01811000021',
    nagadNumber: '01811000022',
    timeSlots: ['12:00', '13:00', '14:00', '18:30', '19:30', '20:30', '21:30'],
    owner: { username: 'sultans_owner', password: 'Owner@123' },
    menu: [
      { name: 'Kacchi Biryani', category: 'Biryani', price: 420 },
      { name: 'Chicken Tikka Biryani', category: 'Biryani', price: 360 },
      { name: 'Shami Kabab', category: 'Sides', price: 100 },
      { name: 'Chicken Tikka', category: 'Sides', price: 220 },
      { name: 'Lemon Mint', category: 'Drinks', price: 90 },
      { name: 'Coke (250ml)', category: 'Drinks', price: 40 },
      { name: 'Shahi Jorda', category: 'Dessert', price: 110 },
    ],
  },
  {
    name: 'Chittagong Mezban House',
    address: 'GEC Circle, Chattogram 4000',
    phone: '01911000003',
    advancePercentage: 35,
    bkashNumber: '01911000031',
    nagadNumber: '01911000032',
    timeSlots: ['12:00', '13:00', '14:00', '19:00', '20:00'],
    owner: { username: 'mezban_owner', password: 'Owner@123' },
    menu: [
      { name: 'Mezbani Beef (Plate)', category: 'Curry', price: 350 },
      { name: 'Kala Bhuna', category: 'Curry', price: 400 },
      { name: 'Chana Dal Gosht', category: 'Curry', price: 260 },
      { name: 'Plain Rice', category: 'Rice', price: 40 },
      { name: 'Mezbani Shutki Bhorta', category: 'Sides', price: 120 },
      { name: 'Doi (Sweet Yoghurt)', category: 'Dessert', price: 90 },
    ],
  },
];

// Unclaimed rows = valid test TxnIDs. Any TxnID NOT listed here = invalid / unpaid.
const gatewayLogs = [
  { provider: 'BKASH', transactionId: 'BKA7X1Q9P2', amount: 300, senderPhone: '01712345601' },
  { provider: 'BKASH', transactionId: 'BKA7X1Q9P3', amount: 500, senderPhone: '01712345602' },
  { provider: 'BKASH', transactionId: 'BKA7X1Q9P4', amount: 800, senderPhone: '01712345603' },
  { provider: 'BKASH', transactionId: 'BKA7X1Q9P5', amount: 1500, senderPhone: '01712345604' },
  { provider: 'BKASH', transactionId: 'BKA7X1Q9P6', amount: 3000, senderPhone: '01712345605' },
  { provider: 'BKASH', transactionId: 'BKA7X1Q9P7', amount: 5000, senderPhone: '01712345606' },
  { provider: 'BKASH', transactionId: 'BKALOW0050', amount: 50, senderPhone: '01712345607' },
  { provider: 'BKASH', transactionId: 'BKAUSED001', amount: 2000, senderPhone: '01712345608', isClaimed: true },
  { provider: 'NAGAD', transactionId: 'NGD5K8M2R1', amount: 300, senderPhone: '01812345601' },
  { provider: 'NAGAD', transactionId: 'NGD5K8M2R2', amount: 600, senderPhone: '01812345602' },
  { provider: 'NAGAD', transactionId: 'NGD5K8M2R3', amount: 1000, senderPhone: '01812345603' },
  { provider: 'NAGAD', transactionId: 'NGD5K8M2R4', amount: 2000, senderPhone: '01812345604' },
  { provider: 'NAGAD', transactionId: 'NGD5K8M2R5', amount: 5000, senderPhone: '01812345605' },
  { provider: 'NAGAD', transactionId: 'NGDLOW0040', amount: 40, senderPhone: '01812345606' },
];

/* ------------------------------ demo bookings ------------------------------ */

// 20 realistic confirmed bookings so every owner dashboard looks alive on first login.
// Each one has a matching claimed gateway payment and a VERIFIED PaymentTransaction,
// exactly like a booking made through the real flow.
const demoCustomers = [
  ['Rahim Uddin', '01711223344'],
  ['Nusrat Jahan', '01822334455'],
  ['Tanvir Ahmed', '01933445566'],
  ['Farhana Akter', '01644556677'],
  ['Sakib Hasan', '01555667788'],
  ['Mitu Rahman', '01766778899'],
  ['Arif Hossain', '01877889900'],
  ['Sumaiya Islam', '01988990011'],
  ['Imran Kabir', '01399001122'],
  ['Lamia Chowdhury', '01712121212'],
  ['Shahriar Alam', '01823232323'],
  ['Tasnim Ferdous', '01934343434'],
  ['Mahmudul Hasan', '01645454545'],
  ['Rupa Begum', '01756565656'],
  ['Jubayer Ahmed', '01867676767'],
  ['Anika Tabassum', '01978787878'],
  ['Kamrul Islam', '01589898989'],
  ['Sadia Afrin', '01790909090'],
  ['Nayeem Khan', '01801010101'],
  ['Mehjabin Nova', '01312131415'],
];

// [restaurantIndex, dayOffset, slotIndex, guests, status, provider, [[menuIndex, qty], ...]]
// Edge cases included: a 1-guest booking, a 12-guest group, cancelled and completed ones, and an overpayment.
const demoPlans = [
  [0, 0, 0, 2, 'CONFIRMED', 'BKASH', [[0, 1], [5, 2]]],
  [0, 0, 1, 4, 'ARRIVED', 'NAGAD', [[0, 2], [3, 4], [5, 4]]],
  [0, 0, 3, 3, 'CONFIRMED', 'BKASH', [[1, 3], [6, 3]]],
  [0, 0, 4, 12, 'CONFIRMED', 'BKASH', [[0, 6], [4, 6], [5, 12], [6, 12]]],
  [0, -1, 3, 2, 'COMPLETED', 'NAGAD', [[2, 2], [5, 2]]],
  [0, -1, 4, 5, 'COMPLETED', 'BKASH', [[0, 2], [1, 1], [3, 5]]],
  [0, 1, 2, 1, 'CONFIRMED', 'NAGAD', [[1, 1]]],
  [0, 2, 5, 6, 'CANCELLED', 'BKASH', [[0, 3], [5, 6]]],
  [1, 0, 0, 2, 'CONFIRMED', 'BKASH', [[0, 2], [4, 2]]],
  [1, 0, 3, 3, 'ARRIVED', 'BKASH', [[1, 2], [3, 1], [5, 3]]],
  [1, 0, 4, 4, 'CONFIRMED', 'NAGAD', [[0, 4], [2, 4], [6, 4]]],
  [1, -1, 4, 2, 'COMPLETED', 'NAGAD', [[1, 2], [4, 2]]],
  [1, 1, 5, 8, 'CONFIRMED', 'BKASH', [[0, 8], [3, 4], [5, 8]]],
  [1, 1, 1, 2, 'CANCELLED', 'NAGAD', [[2, 3]]],
  [2, 0, 0, 3, 'CONFIRMED', 'NAGAD', [[0, 3], [3, 3], [5, 3]]],
  [2, 0, 3, 5, 'ARRIVED', 'BKASH', [[1, 2], [2, 2], [3, 5]]],
  [2, -1, 3, 4, 'COMPLETED', 'BKASH', [[0, 4], [3, 4], [4, 1]]],
  [2, 1, 4, 2, 'CONFIRMED', 'NAGAD', [[1, 1], [3, 2], [5, 2]]],
  [2, 2, 1, 10, 'CONFIRMED', 'BKASH', [[0, 10], [3, 10], [4, 2]]],
  [2, 3, 0, 2, 'CONFIRMED', 'NAGAD', [[2, 2], [3, 2]]],
];

async function seedDemoBookings(created) {
  const today = todayInDhaka();
  for (let i = 0; i < demoPlans.length; i += 1) {
    const [rIdx, dayOffset, slotIdx, guests, status, provider, lines] = demoPlans[i];
    const { restaurant, menu } = created[rIdx];
    const [customerName, customerPhone] = demoCustomers[i];

    const items = lines.map(([mIdx, quantity]) => {
      const m = menu[mIdx];
      return { menuItem: m._id, itemNameSnapshot: m.name, unitPrice: m.price, quantity, subtotal: m.price * quantity };
    });
    const totalBill = items.reduce((sum, it) => sum + it.subtotal, 0);
    const advanceRequired = Math.ceil((totalBill * restaurant.advancePercentage) / 100);
    // One customer overpays (round number) — shows that extra advance reduces the due.
    const paid = i === 3 ? Math.ceil(advanceRequired / 500) * 500 : advanceRequired;

    const booking = await Booking.create({
      tokenCode: `TKN-${1001 + i}`,
      restaurant: restaurant._id,
      customerName,
      customerPhone,
      bookingDate: addDays(today, dayOffset),
      arrivalTime: restaurant.timeSlots[slotIdx],
      guestsCount: guests,
      items,
      totalBill,
      advanceRequired,
      status,
    });

    const transactionId = `${provider === 'BKASH' ? 'BKADEMO' : 'NGDDEMO'}${String(i + 1).padStart(3, '0')}`;
    await GatewayIncomingLog.create({
      provider,
      transactionId,
      amount: paid,
      senderPhone: customerPhone,
      isClaimed: true,
      claimedBy: booking._id,
    });
    await PaymentTransaction.create({
      booking: booking._id,
      restaurant: restaurant._id,
      provider,
      transactionId,
      expectedAmount: advanceRequired,
      receivedAmount: paid,
      verificationStatus: 'VERIFIED',
      verifiedAt: new Date(),
    });
  }
  return demoPlans.length;
}

async function main() {
  await connectDB();

  console.log('🧹 Clearing existing data…');
  await Promise.all([
    PaymentTransaction.deleteMany({}),
    Booking.deleteMany({}),
    MenuItem.deleteMany({}),
    OwnerUser.deleteMany({}),
    Restaurant.deleteMany({}),
    GatewayIncomingLog.deleteMany({}),
  ]);

  // Re-create all indexes exactly as defined in the models.
  await Promise.all([Restaurant, OwnerUser, MenuItem, Booking, PaymentTransaction, GatewayIncomingLog].map((m) => m.syncIndexes()));

  const created = []; // { restaurant, menu } for demo bookings
  for (const r of restaurants) {
    const restaurant = await Restaurant.create({
      name: r.name,
      address: r.address,
      phone: r.phone,
      advancePercentage: r.advancePercentage,
      bkashNumber: r.bkashNumber,
      nagadNumber: r.nagadNumber,
      timeSlots: r.timeSlots,
    });
    const menu = await MenuItem.insertMany(r.menu.map((m) => ({ ...m, restaurant: restaurant._id })));
    created.push({ restaurant, menu: menu.filter((m) => m.isAvailable) });
    await OwnerUser.create({
      restaurant: restaurant._id,
      username: r.owner.username,
      passwordHash: await bcrypt.hash(r.owner.password, 10),
    });
    console.log(`🍽️  ${r.name} (advance ${r.advancePercentage}%) — owner: ${r.owner.username} / ${r.owner.password}`);
  }

  await GatewayIncomingLog.insertMany(gatewayLogs.map((g) => ({ ...g, isClaimed: Boolean(g.isClaimed) })));

  const demoCount = await seedDemoBookings(created);
  console.log(`\n📋 ${demoCount} demo bookings created (owner dashboards are pre-filled).`);

  console.log('\n💸 Test transactions:');
  for (const g of gatewayLogs) {
    console.log(`   ${g.provider.padEnd(5)} ${g.transactionId}  ৳${String(g.amount).padStart(5)}  ${g.isClaimed ? '(already used)' : 'valid'}`);
  }
  console.log('   Any other TxnID (e.g. FAKE123456) → invalid / unpaid');
  console.log('\n✅ Seed complete. Now run: npm run dev');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
