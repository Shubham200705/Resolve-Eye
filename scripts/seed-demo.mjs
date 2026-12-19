// ResolveEye — realistic demo data
// ---------------------------------------------------------------
// Creates demo accounts, places and complaints by running the REAL
// application flow (users file complaints, managers respond/resolve,
// reporters rate or reopen) through the same RPCs the app uses, so every
// trigger, notification and status-history rule runs. Afterwards it
// backdates timestamps (service role) so timelines and Resolution Scores
// look like real history.
//
//   node --env-file=.env.local scripts/seed-demo.mjs
//
// Requires: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and
// SUPABASE_SECRET_KEY (service role / secret key — keep it server-side).
// All demo accounts use @example.com addresses (no e-mails are sent).
import { createClient } from '@supabase/supabase-js';

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SECRET = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const PASSWORD = process.env.DEMO_PASSWORD || 'Resolve@2026';

if (!URL_ || !ANON || !SECRET) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY or SUPABASE_SECRET_KEY.');
  process.exit(1);
}

const admin = createClient(URL_, SECRET, { auth: { persistSession: false, autoRefreshToken: false } });
const HOUR = 36e5;
const NOW = Date.now();
const iso = (ms) => new Date(ms).toISOString();
const die = (msg, err) => {
  console.error(`\n✗ ${msg}`, err?.message ?? err ?? '');
  process.exit(1);
};

// ---------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------
const ACCOUNTS = {
  admin: { email: 'admin@example.com', name: 'Asha Verma', role: 'admin' },
  ravi: { email: 'ravi.kumar@example.com', name: 'Ravi Kumar', role: 'management', org: 'Green Valley Stays', phone: '+91 98450 11223' },
  meera: { email: 'meera.nair@example.com', name: 'Meera Nair', role: 'management', org: 'Spice Route Hospitality', phone: '+91 99000 44556' },
  anil: { email: 'anil.desai@example.com', name: 'Anil Desai', role: 'management', org: 'Lakeview Living', phone: '+91 98220 77889' },
  aarav: { email: 'aarav.sharma@example.com', name: 'Aarav Sharma', phone: '+91 98765 43210' },
  priya: { email: 'priya.iyer@example.com', name: 'Priya Iyer' },
  rohan: { email: 'rohan.mehta@example.com', name: 'Rohan Mehta' },
  sneha: { email: 'sneha.reddy@example.com', name: 'Sneha Reddy' },
  karthik: { email: 'karthik.rao@example.com', name: 'Karthik Rao' },
  fatima: { email: 'fatima.shaikh@example.com', name: 'Fatima Shaikh' },
  neha: { email: 'neha.gupta@example.com', name: 'Neha Gupta' },
  vikram: { email: 'vikram.singh@example.com', name: 'Vikram Singh' },
  deepak: { email: 'deepak.joshi@example.com', name: 'Deepak Joshi', pendingManagement: 'Hilltop Boys PG, Kothrud' },
};

const ids = {};
const clients = {};

async function ensureAccounts() {
  const { data: list, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (error) die('Could not list users — check SUPABASE_SECRET_KEY', error);
  const existing = new Map(list.users.map((u) => [u.email, u.id]));

  for (const [key, a] of Object.entries(ACCOUNTS)) {
    if (existing.has(a.email)) {
      ids[key] = existing.get(a.email);
      continue;
    }
    const { data, error: e } = await admin.auth.admin.createUser({
      email: a.email,
      password: PASSWORD,
      email_confirm: true,
      user_metadata: {
        full_name: a.name,
        phone: a.phone ?? null,
        wants_management: Boolean(a.pendingManagement),
        organization_name: a.pendingManagement ?? null,
      },
    });
    if (e) die(`Could not create ${a.email}`, e);
    ids[key] = data.user.id;
  }

  // Roles are granted by the service role exactly as an admin bootstrap would.
  for (const [key, a] of Object.entries(ACCOUNTS)) {
    if (!a.role) continue;
    const patch = a.role === 'management'
      ? { role: 'management', management_status: 'approved', organization_name: a.org, phone: a.phone }
      : { role: a.role };
    const { error: e } = await admin.from('profiles').update(patch).eq('id', ids[key]);
    if (e) die(`Could not set role for ${a.email} (did you run supabase/setup.sql?)`, e);
  }
}

async function as(key) {
  if (clients[key]) return clients[key];
  const c = createClient(URL_, ANON, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await c.auth.signInWithPassword({ email: ACCOUNTS[key].email, password: PASSWORD });
  if (error) die(`Sign-in failed for ${ACCOUNTS[key].email}`, error);
  clients[key] = c;
  return c;
}

// ---------------------------------------------------------------
// Places (fictional businesses in real localities)
// ---------------------------------------------------------------
const PLACES = [
  {
    key: 'greenvalley', manager: 'ravi', name: 'Green Valley PG for Men', category: 'pg', city: 'Bengaluru',
    address: '27, 14th Main Road, Sector 2, HSR Layout', lat: 12.9116, lng: 77.6474,
    description: 'Paying-guest accommodation for working professionals with single, double and triple sharing rooms. Includes breakfast and dinner, Wi-Fi, housekeeping, washing machine and 24×7 security.',
    image: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=1200&q=80', phone: '+91 98450 11223', show: true,
  },
  {
    key: 'saikrupa', manager: 'ravi', name: 'Sai Krupa Boys Hostel', category: 'hostel', city: 'Bengaluru',
    address: '112, 5th Block, Koramangala', lat: 12.9352, lng: 77.6245,
    description: 'Hostel for students and interns close to Forum Mall. Shared rooms, mess with three meals, study room and RO drinking water.',
    image: 'https://images.unsplash.com/photo-1520277739336-7bf67edfa768?w=1200&q=80', show: false,
  },
  {
    key: 'lakeview', manager: 'anil', name: "Lakeview Women's Hostel", category: 'hostel', city: 'Bengaluru',
    address: '640, 100 Feet Road, HAL 2nd Stage, Indiranagar', lat: 12.9719, lng: 77.6412,
    description: "Secure women's hostel with biometric entry, CCTV in common areas, a 9:30 pm curfew, mess, gym and a terrace study lounge.",
    image: 'https://images.unsplash.com/photo-1525894699582-404a9b9e9045?w=1200&q=80', phone: '+91 98220 77889', email: 'stay@lakeview.example.com', show: true,
  },
  {
    key: 'spiceroute', manager: 'meera', name: 'Spice Route Kitchen', category: 'restaurant', city: 'Bengaluru',
    address: '45, Church Street, Shanthala Nagar', lat: 12.9752, lng: 77.6036,
    description: 'Casual dining restaurant serving North Indian, Chettinad and coastal Karnataka dishes. Popular for lunch thalis and weekend biryani.',
    image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34f6?w=1200&q=80', phone: '+91 99000 44556', show: true,
  },
  {
    key: 'udupi', manager: 'meera', name: 'Udupi Sagar Veg Restaurant', category: 'restaurant', city: 'Bengaluru',
    address: '9th Main Road, 4th Block, Jayanagar', lat: 12.925, lng: 77.5838,
    description: 'Pure vegetarian South Indian restaurant known for dosas, idli-vada and filter coffee. Self-service counter and family dining hall.',
    image: 'https://images.unsplash.com/photo-1630383249896-424e482df921?w=1200&q=80', show: false,
  },
  {
    key: 'comfort', manager: 'anil', name: 'Comfort Stay PG for Women', category: 'pg', city: 'Pune',
    address: 'Lane 6, Karve Nagar, Kothrud', lat: 18.4895, lng: 73.8177,
    description: 'PG for women students and professionals near MIT and Cummins College. Home-style food, laundry, hot water and power backup.',
    image: null, show: false,
  },
  {
    key: 'dhaba', manager: null, name: 'Punjab Da Dhaba', category: 'restaurant', city: 'Gurugram',
    address: 'SCO 14, Sector 29 Market', lat: 28.4683, lng: 77.0624,
    description: 'Late-night Punjabi dhaba serving butter chicken, dal makhani, tandoori rotis and lassi.',
    image: null, show: false,
  },
  {
    key: 'scholars', manager: null, name: 'Scholars Den Hostel', category: 'hostel', city: 'Delhi',
    address: 'Block D, Laxmi Nagar, near Metro Station', lat: 28.6304, lng: 77.2773,
    description: 'Budget hostel for competitive-exam aspirants with AC and non-AC rooms, library hours till midnight and mess facility.',
    image: null, show: false,
  },
];

const placeIds = {};

async function ensurePlaces() {
  const { data: existing } = await admin.from('places').select('id, name');
  const byName = new Map((existing ?? []).map((p) => [p.name, p.id]));
  for (const p of PLACES) {
    if (byName.has(p.name)) {
      placeIds[p.key] = byName.get(p.name);
      continue;
    }
    const { data, error } = await admin
      .from('places')
      .insert({
        name: p.name, category: p.category, city: p.city, address: p.address, latitude: p.lat, longitude: p.lng,
        description: p.description, image_url: p.image, contact_phone: p.phone ?? null, contact_email: p.email ?? null,
        show_contact: p.show, approval_status: 'approved', management_id: p.manager ? ids[p.manager] : null,
        created_by: ids.admin,
      })
      .select('id')
      .single();
    if (error) die(`Could not create place ${p.name}`, error);
    placeIds[p.key] = data.id;
  }

  // A place submitted by a manager that is still waiting for admin approval (real flow).
  if (!byName.has('Sunrise Co-living PG')) {
    const anil = await as('anil');
    const { error } = await anil.from('places').insert({
      name: 'Sunrise Co-living PG', category: 'pg', city: 'Pune', address: 'Survey 45, Baner Road, Baner',
      latitude: 18.559, longitude: 73.7868,
      description: 'New co-living space with private rooms, shared kitchen and co-working area. Opening next month.',
    });
    if (error) die('Could not create pending place', error);
  }
}

// ---------------------------------------------------------------
// Complaints — each runs through the real lifecycle
// ---------------------------------------------------------------
// end: sent | responded | in_progress | resolved | closed | reopened | withdrawn
// t: hours after reporting for respond / fix / resolve / close events
const C = (o) => o;
const COMPLAINTS = [
  // ---- Green Valley PG (6 rated → score shown) ----
  C({ place: 'greenvalley', by: 'aarav', days: 58, cat: 'water_supply', sev: 'high', loc: '2nd floor, all rooms',
    title: 'No water supply on 2nd floor since morning',
    desc: 'There has been no water in any bathroom on the 2nd floor since 6 am. We could not bathe before office and the washing machine is also not working. Other floors seem to have water.',
    end: 'closed', respond: 'Sorry for the trouble. The overhead tank valve for the 2nd floor is jammed, plumber is coming by 11 am.', tRespond: 1.5, tFix: 2,
    resolve: 'Plumber replaced the jammed gate valve on the 2nd floor line. Water supply restored at 1:30 pm.', tResolve: 7,
    feedback: { solved: true, e: 5, s: 5, r: 5, sat: 5, c: 'Very quick response, water came back the same afternoon.' }, supporters: ['rohan', 'karthik'] }),
  C({ place: 'greenvalley', by: 'rohan', days: 47, cat: 'food_quality', sev: 'medium', loc: 'Dining area',
    title: 'Dinner rice undercooked three days in a row',
    desc: 'The rice served at dinner on Monday, Tuesday and Wednesday was hard and undercooked. Several residents skipped dinner. The dal was also very watery on Tuesday.',
    end: 'closed', respond: 'Thank you for reporting. We have spoken to the cook and changed the rice brand. Please let us know about tonight.', tRespond: 5, tFix: 6,
    resolve: 'Switched to Sona Masoori rice and the cook now uses the pressure cooker for large batches. Warden will check dinner daily.', tResolve: 30,
    feedback: { solved: true, e: 4, s: 4, r: 4, sat: 4, c: 'Better now, dal still a bit thin sometimes.' } }),
  C({ place: 'greenvalley', by: 'karthik', days: 40, cat: 'electricity', sev: 'high', loc: 'Room 304',
    title: 'Power socket sparking in room 304',
    desc: 'The switchboard near the study table in room 304 sparks when we plug in a laptop charger. We stopped using it. It smells of burning plastic.',
    end: 'closed', respond: 'Please do not use that board. Electrician will come today evening.', tRespond: 0.8, tFix: 1,
    resolve: 'Electrician replaced the damaged socket and the loose wiring behind the switchboard. Tested with load.', tResolve: 9,
    feedback: { solved: true, e: 5, s: 5, r: 5, sat: 5 } }),
  C({ place: 'greenvalley', by: 'aarav', days: 33, cat: 'cleanliness_hygiene', sev: 'medium', loc: 'Common washroom, ground floor',
    title: 'Common washroom not cleaned for two days',
    desc: 'The ground floor common washroom has not been cleaned since Saturday. Dustbin is overflowing and there is a bad smell in the corridor.',
    end: 'closed', respond: 'Our housekeeping staff was on leave. A replacement has joined from today.', tRespond: 14, tFix: 15,
    resolve: 'Washroom deep-cleaned. Housekeeping schedule now twice daily with a signed checklist on the door.', tResolve: 26,
    feedback: { solved: true, e: 4, s: 3, r: 3, sat: 3, c: 'Fixed but took a full day to respond.' } }),
  C({ place: 'greenvalley', by: 'karthik', days: 21, cat: 'facilities', sev: 'low', loc: 'Whole building',
    title: 'Wi-Fi very slow after 9 pm',
    desc: 'Internet speed drops below 1 Mbps every night after 9 pm. Video calls keep disconnecting. This has been happening for about two weeks.',
    end: 'closed', reopenReason: 'Speed improved for two days but it is slow again after 10 pm.',
    respond: 'We are checking with the internet provider about the plan.', tRespond: 20, tFix: 22,
    resolve: 'Router restarted and provider says the line is fine.', tResolve: 70,
    resolve2: 'Upgraded the plan from 100 Mbps to 300 Mbps and added a second access point on the 3rd floor.', tResolve2: 160,
    feedback: { solved: true, e: 3, s: 2, r: 3, sat: 3, c: 'Works now but needed to reopen once.' } }),
  C({ place: 'greenvalley', by: 'rohan', days: 12, cat: 'maintenance', sev: 'low', loc: 'Room 210',
    title: 'Cupboard door hinge broken',
    desc: 'The left door of the wardrobe in room 210 has a broken hinge and does not close. Cannot lock my belongings.',
    end: 'closed', respond: 'Carpenter visit scheduled for Thursday.', tRespond: 6, tFix: 48,
    resolve: 'Carpenter replaced both hinges and fixed the lock latch.', tResolve: 60,
    feedback: { solved: true, e: 5, s: 4, r: 4, sat: 4 } }),
  C({ place: 'greenvalley', by: 'vikram', days: 2, cat: 'water_supply', sev: 'medium', loc: '3rd floor',
    title: 'Geyser not heating in 3rd floor bathroom',
    desc: 'The geyser in the 3rd floor bathroom only gives lukewarm water since yesterday. Mornings are very cold to bathe.',
    end: 'in_progress', respond: 'Electrician has checked — the heating element needs replacement. Ordered the part.', tRespond: 3, tFix: 4, supporters: ['karthik'] }),
  C({ place: 'greenvalley', by: 'aarav', hoursAgo: 5, cat: 'safety', sev: 'high', loc: 'Main gate',
    title: 'Main gate lock broken, gate stays open at night',
    desc: 'The main gate latch is broken and the gate stays open all night. The security guard was not at the gate at 1 am last night. Anyone can walk in.',
    end: 'sent', ai: true, supporters: ['rohan', 'karthik', 'vikram'], comments: [['rohan', 'Same here, I came back at 12:30 and nobody was at the gate.']] }),

  // ---- Lakeview Women's Hostel (5 rated) ----
  C({ place: 'lakeview', by: 'priya', days: 52, cat: 'safety', sev: 'critical', loc: 'Back staircase',
    title: 'CCTV camera on back staircase not working',
    desc: 'The CCTV camera covering the back staircase has been off for a week (no red light). This staircase leads to the parking area and is poorly lit at night.',
    end: 'closed', respond: 'Thank you for flagging this. Technician called immediately.', tRespond: 0.5, tFix: 1,
    resolve: 'Camera power adapter replaced, recording verified. Added two LED lights on the staircase.', tResolve: 6,
    feedback: { solved: true, e: 5, s: 5, r: 5, sat: 5, c: 'Excellent, fixed within hours.' } }),
  C({ place: 'lakeview', by: 'sneha', days: 44, cat: 'food_quality', sev: 'high', loc: 'Mess',
    title: 'Found insect in breakfast poha',
    desc: 'I found a small insect in my poha at breakfast today. Two other girls also complained to the mess staff. Kitchen hygiene needs checking.',
    end: 'closed', respond: 'We are very sorry. The kitchen has been inspected and the poha stock discarded.', tRespond: 2, tFix: 3,
    resolve: 'Pest control done in kitchen and store room. Dry stock now kept in sealed containers. Weekly inspection started.', tResolve: 28,
    feedback: { solved: true, e: 4, s: 4, r: 5, sat: 4 } }),
  C({ place: 'lakeview', by: 'fatima', days: 36, cat: 'water_supply', sev: 'medium', loc: 'Floor 1',
    title: 'Drinking water RO giving bad taste',
    desc: 'The RO water purifier on the 1st floor has had a strange metallic taste for 3 days. Many of us are buying bottled water.',
    end: 'closed', respond: 'RO service engineer booked for tomorrow.', tRespond: 8, tFix: 20,
    resolve: 'RO filters and membrane replaced. TDS now 85 ppm, report pasted next to the purifier.', tResolve: 30,
    feedback: { solved: true, e: 5, s: 4, r: 4, sat: 5 } }),
  C({ place: 'lakeview', by: 'neha', days: 25, cat: 'staff_behaviour', sev: 'medium', loc: 'Reception',
    title: 'Night warden rude when returning before curfew',
    desc: 'I returned at 9:15 pm, before the 9:30 curfew, and the night warden shouted at me in front of visitors and refused to open the gate for five minutes.',
    end: 'closed', respond: 'We apologise. We have spoken to the warden and reviewed the CCTV footage.', tRespond: 10, tFix: 12,
    resolve: 'Warden has been given a formal warning and gate timings are now displayed clearly. Please inform us of any repeat.', tResolve: 40,
    feedback: { solved: false, e: 2, s: 3, r: 3, sat: 2, c: 'Apology given, but the same warden is still rude.' } }),
  C({ place: 'lakeview', by: 'priya', days: 15, cat: 'maintenance', sev: 'low', loc: 'Room 12',
    title: 'Ceiling fan making loud noise',
    desc: 'The fan in room 12 makes a loud clicking noise at all speeds and wobbles. It is difficult to sleep.',
    end: 'closed', respond: 'Electrician will check tomorrow morning.', tRespond: 4, tFix: 16,
    resolve: 'Fan bearings replaced and blades balanced.', tResolve: 20,
    feedback: { solved: true, e: 5, s: 5, r: 4, sat: 5 } }),
  C({ place: 'lakeview', by: 'sneha', days: 4, cat: 'facilities', sev: 'low', loc: 'Laundry room',
    title: 'Washing machine out of order',
    desc: 'One of the two washing machines in the laundry room shows error E21 and does not drain. There is a long queue for the other machine.',
    end: 'resolved', respond: 'Service request raised with the company.', tRespond: 9, tFix: 10,
    resolve: 'Technician cleaned the drain pump filter, machine working again.', tResolve: 50 }),

  // ---- Spice Route Kitchen (5 rated) ----
  C({ place: 'spiceroute', by: 'rohan', days: 50, cat: 'food_quality', sev: 'high', loc: 'Table 7',
    title: 'Chicken biryani served stale and smelling sour',
    desc: 'Ordered chicken biryani at lunch. The rice smelled sour and the chicken was cold inside. Waiter replaced it but the second plate was the same.',
    end: 'closed', respond: 'We are extremely sorry. Refund processed and the batch discarded.', tRespond: 3, tFix: 4,
    resolve: 'Biryani is now cooked in two smaller batches per service, and nothing older than 3 hours is served. Kitchen head counselled.', tResolve: 26,
    feedback: { solved: true, e: 4, s: 4, r: 4, sat: 4 } }),
  C({ place: 'spiceroute', by: 'fatima', days: 42, cat: 'cleanliness_hygiene', sev: 'medium', loc: 'Washroom',
    title: 'Restaurant washroom had no soap or water',
    desc: 'Washroom had no soap, no paper towels and the tap was not working on Sunday afternoon. Hard to wash hands before eating.',
    end: 'closed', respond: 'Thank you. Staff assigned to check washrooms every hour now.', tRespond: 2, tFix: 3,
    resolve: 'Tap repaired, soap and paper dispensers refilled, hourly checklist introduced.', tResolve: 8,
    feedback: { solved: true, e: 5, s: 5, r: 5, sat: 4 } }),
  C({ place: 'spiceroute', by: 'karthik', days: 30, cat: 'staff_behaviour', sev: 'low', loc: 'Billing counter',
    title: 'Service charge added without informing',
    desc: 'A 10% service charge was added to the bill without asking. When I asked to remove it the cashier argued with me.',
    end: 'closed', respond: 'Service charge is optional and has been refunded. We have briefed the billing staff.', tRespond: 18, tFix: 19,
    resolve: 'Service charge removed from default billing. Menu and bills now say it is optional.', tResolve: 30,
    feedback: { solved: true, e: 5, s: 4, r: 3, sat: 4 } }),
  C({ place: 'spiceroute', by: 'neha', days: 18, cat: 'food_quality', sev: 'medium', loc: 'Home delivery',
    title: 'Paneer dish had hair in it',
    desc: 'The paneer butter masala delivered last night had a long hair in it. Photo attached in the delivery app complaint as well.',
    end: 'closed', respond: 'We are sorry. Kitchen staff now wear hair nets at all times.', tRespond: 6, tFix: 7,
    resolve: 'Hair nets and caps made mandatory, checked by the shift manager at the start of each shift.', tResolve: 20,
    feedback: { solved: true, e: 4, s: 4, r: 4, sat: 3 } }),
  C({ place: 'spiceroute', by: 'vikram', days: 9, cat: 'facilities', sev: 'low', loc: 'Parking',
    title: 'No wheelchair access at entrance',
    desc: 'My father uses a wheelchair and there is no ramp at the entrance, only three steps. Staff had to lift the chair.',
    end: 'closed', respond: 'Thank you for raising this. We are getting a portable ramp.', tRespond: 12, tFix: 30,
    resolve: 'Portable aluminium ramp purchased and kept at the entrance. Staff trained to assist.', tResolve: 120,
    feedback: { solved: true, e: 5, s: 3, r: 4, sat: 5, c: 'Took a few days but a good solution.' } }),
  C({ place: 'spiceroute', by: 'priya', days: 1, cat: 'cleanliness_hygiene', sev: 'medium', loc: 'Family dining area',
    title: 'Cockroach seen near family dining tables',
    desc: 'Saw a cockroach crawling on the wall next to the family dining tables during dinner. Informed the waiter, nothing was done.',
    end: 'responded', respond: 'Thank you for informing us. Pest control has been booked for this weekend.', tRespond: 5, ai: true }),

  // ---- Udupi Sagar ----
  C({ place: 'udupi', by: 'sneha', days: 20, cat: 'food_quality', sev: 'medium', loc: 'Counter',
    title: 'Sambar served cold at breakfast',
    desc: 'Sambar served with idli at 8 am was cold for the last two visits. Asked for hot sambar and was told it would take time.',
    end: 'closed', respond: 'Sorry. We have added a bain-marie to keep sambar hot at the counter.', tRespond: 4, tFix: 5,
    resolve: 'Electric bain-marie installed at the service counter.', tResolve: 48,
    feedback: { solved: true, e: 5, s: 4, r: 5, sat: 5 } }),
  C({ place: 'udupi', by: 'aarav', days: 6, cat: 'cleanliness_hygiene', sev: 'low', loc: 'Self-service area',
    title: 'Tables not wiped between customers',
    desc: 'During lunch rush the tables are not cleaned between customers. Food bits and spilled sambar left on table.',
    end: 'withdrawn' }),

  // ---- Sai Krupa Boys Hostel ----
  C({ place: 'saikrupa', by: 'karthik', days: 10, cat: 'electricity', sev: 'high', loc: 'Whole building',
    title: 'Power backup not working during outages',
    desc: 'There were three power cuts this week and the inverter/generator backup did not start. Fans, lights and Wi-Fi all go off for 1–2 hours. Exams are next week.',
    end: 'in_progress', respond: 'Generator battery is dead. New battery ordered, arriving in 2 days.', tRespond: 20, tFix: 22,
    supporters: ['rohan', 'vikram'], comments: [['vikram', 'Also affecting the water pump, no water during outages.']] }),
  C({ place: 'saikrupa', by: 'rohan', days: 3, cat: 'food_quality', sev: 'medium', loc: 'Mess',
    title: 'Same menu repeated every day for two weeks',
    desc: 'Lunch has been rice, dal and cabbage every single day for two weeks. No variety despite the menu board showing different items.',
    end: 'sent', supporters: ['karthik'] }),

  // ---- Comfort Stay PG ----
  C({ place: 'comfort', by: 'fatima', days: 7, cat: 'maintenance', sev: 'medium', loc: 'Room 5, bathroom',
    title: 'Water leaking from bathroom ceiling',
    desc: 'Water is dripping from the bathroom ceiling in room 5, probably from the room above. The ceiling paint is peeling and there is a damp smell.',
    end: 'reopened', respond: 'Plumber will check the room above.', tRespond: 10, tFix: 11,
    resolve: 'Plumber sealed the pipe joint in room 8 bathroom.', tResolve: 40,
    reopenReason: 'The leak stopped for a day but started again this morning, same spot.' }),
  C({ place: 'comfort', by: 'neha', days: 3, cat: 'safety', sev: 'high', loc: 'Kitchen',
    title: 'Gas cylinder smell in kitchen at night',
    desc: 'There is a faint gas smell in the PG kitchen every night after dinner. The regulator looks old. Worried about safety.',
    end: 'responded', respond: 'Gas agency mechanic is coming tomorrow to check the regulator and pipe. Please keep the window open.', tRespond: 2, ai: true }),

  // ---- No management yet (stays "Reported") ----
  C({ place: 'dhaba', by: 'vikram', days: 4, cat: 'food_quality', sev: 'medium', loc: 'Takeaway',
    title: 'Takeaway dal makhani leaked and was half quantity',
    desc: 'The takeaway container for dal makhani was not sealed, leaked in the bag, and the quantity was about half of a full portion even though I paid for full.',
    end: 'reported' }),
  C({ place: 'scholars', by: 'karthik', days: 2, cat: 'facilities', sev: 'medium', loc: 'Library',
    title: 'Library closes at 10 pm instead of midnight',
    desc: 'The library is advertised as open till midnight, but for the last week it is locked at 10 pm. Many of us study late for exams.',
    end: 'reported', supporters: ['rohan'] }),
];

async function existingSeedCount() {
  const { count } = await admin.from('complaints').select('id', { count: 'exact', head: true }).in('user_id', Object.values(ids));
  return count ?? 0;
}

async function rpc(client, fn, args) {
  const { error } = await client.rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
}

async function runComplaint(spec) {
  const placeId = placeIds[spec.place];
  const manager = PLACES.find((p) => p.key === spec.place).manager;
  const reporter = await as(spec.by);
  const t0 = spec.hoursAgo != null ? NOW - spec.hoursAgo * HOUR : NOW - spec.days * 24 * HOUR - (3 + Math.random() * 6) * HOUR;
  const at = (h) => Math.min(t0 + h * HOUR, NOW - 60_000);

  const { data: c, error } = await reporter
    .from('complaints')
    .insert({
      user_id: ids[spec.by], place_id: placeId, title: spec.title, description: spec.desc, category: spec.cat,
      severity: spec.sev, location_details: spec.loc, occurred_at: iso(t0 - 1.5 * HOUR), is_public: true,
    })
    .select('id, complaint_number')
    .single();
  if (error) throw new Error(`insert: ${error.message}`);

  // AI suggestion and community activity happen while the complaint is fresh/open.
  if (spec.ai) {
    await reporter.from('complaint_ai_analysis').insert({
      complaint_id: c.id, suggested_category: spec.cat, suggested_severity: spec.sev,
      summary: spec.title + '.', next_steps: ['Keep photos or videos as evidence', 'Note the dates and times it happens', 'Follow up if there is no response within 24 hours'],
      model: 'gemini-3.5-flash-lite',
    });
  }

  for (const s of spec.supporters ?? []) {
    await rpc(await as(s), 'toggle_support', { p_complaint: c.id });
  }
  for (const [who, body] of spec.comments ?? []) {
    const cl = await as(who);
    const { error: ce } = await cl.from('complaint_comments').insert({ complaint_id: c.id, user_id: ids[who], body });
    if (ce) throw new Error(`comment: ${ce.message}`);
  }


  // Backdate immediately so the hourly submission limit reflects real history.
  await admin.from('complaints').update({ created_at: iso(t0) }).eq('id', c.id);

  // Timeline event times, in the order the RPCs below will create them.
  const events = [t0, t0 + 1000];

  if (spec.end === 'withdrawn') {
    await rpc(reporter, 'withdraw_complaint', { p_complaint: c.id });
    events.push(t0 + 2 * HOUR);
  }

  let mgr = null;
  if (manager && spec.respond) {
    mgr = await as(manager);
    await rpc(mgr, 'respond_to_complaint', { p_complaint: c.id, p_message: spec.respond });
    events.push(at(spec.tRespond));
  }
  if (mgr && spec.tFix && spec.end !== 'responded') {
    await rpc(mgr, 'update_complaint_status', { p_complaint: c.id, p_status: 'in_progress', p_message: null });
    events.push(at(spec.tFix));
  }
  if (mgr && spec.resolve && ['resolved', 'closed', 'reopened'].includes(spec.end)) {
    await rpc(mgr, 'update_complaint_status', { p_complaint: c.id, p_status: 'resolved', p_message: spec.resolve });
    events.push(at(spec.tResolve));
    if (spec.reopenReason) {
      await rpc(reporter, 'reopen_complaint', { p_complaint: c.id, p_reason: spec.reopenReason });
      events.push(at(spec.tResolve + 20));
      if (spec.resolve2) {
        await rpc(mgr, 'update_complaint_status', { p_complaint: c.id, p_status: 'resolved', p_message: spec.resolve2 });
        events.push(at(spec.tResolve2));
      }
    }
  }
  if (spec.end === 'closed' && spec.feedback) {
    const f = spec.feedback;
    await rpc(reporter, 'submit_feedback', {
      p_complaint: c.id, p_problem_solved: f.solved, p_effectiveness: f.e, p_speed: f.s,
      p_responsiveness: f.r, p_satisfaction: f.sat, p_comments: f.c ?? null,
    });
    events.push(at((spec.tResolve2 ?? spec.tResolve) + 10));
  }

  await backdate(c.id, t0, events, spec);
  return c.complaint_number;
}

/** Rewrites timestamps (service role) so the history looks real. */
async function backdate(id, t0, events, spec) {
  const { data: updates } = await admin.from('complaint_updates').select('id').eq('complaint_id', id).order('created_at');
  for (let i = 0; i < (updates ?? []).length; i++) {
    await admin.from('complaint_updates').update({ created_at: iso(events[i] ?? events.at(-1)) }).eq('id', updates[i].id);
  }

  const { data: responses } = await admin.from('complaint_responses').select('id').eq('complaint_id', id).order('created_at');
  for (const r of responses ?? []) await admin.from('complaint_responses').update({ created_at: iso(events[2]) }).eq('id', r.id);

  const { data: row } = await admin.from('complaints').select('status, first_response_at, resolved_at, closed_at').eq('id', id).single();
  const last = events.at(-1);
  const patch = { created_at: iso(t0), updated_at: iso(last) };
  if (row.first_response_at) patch.first_response_at = iso(events[2]);
  if (row.resolved_at) patch.resolved_at = iso(spec.resolve2 ? t0 + spec.tResolve2 * HOUR : t0 + spec.tResolve * HOUR);
  if (row.closed_at) patch.closed_at = iso(last);
  await admin.from('complaints').update(patch).eq('id', id);

  await admin.from('feedback').update({ created_at: iso(last) }).eq('complaint_id', id);
  await admin.from('complaint_ai_analysis').update({ created_at: iso(t0) }).eq('complaint_id', id);
  await admin.from('complaint_support').update({ created_at: iso(Math.min(t0 + 3 * HOUR, NOW - 60_000)) }).eq('complaint_id', id);
  await admin.from('complaint_comments').update({ created_at: iso(Math.min(t0 + 2 * HOUR, NOW - 60_000)) }).eq('complaint_id', id);

  // Notifications about this complaint: dated to the latest event; old ones already read.
  const read = NOW - last > 2 * 24 * HOUR;
  await admin.from('notifications').update({ created_at: iso(last), is_read: read }).like('link', `%${id}`);
}

// ---------------------------------------------------------------
async function main() {
  console.log('Seeding ResolveEye demo data…');
  const { error: ping } = await admin.from('issue_categories').select('slug').limit(1);
  if (ping) die('Database is not set up. Run supabase/setup.sql in the Supabase SQL Editor first.', ping);

  await ensureAccounts();
  console.log(`✓ ${Object.keys(ACCOUNTS).length} accounts`);
  await ensurePlaces();
  console.log(`✓ ${PLACES.length + 1} places (1 pending approval)`);

  if ((await existingSeedCount()) > 0) {
    console.log('• Demo complaints already exist — skipping complaint creation.');
  } else {
    for (const spec of COMPLAINTS) {
      try {
        const n = await runComplaint(spec);
        process.stdout.write(`  ${n} ${spec.end.padEnd(11)} ${spec.title}\n`);
      } catch (e) {
        die(`Failed on “${spec.title}”`, e);
      }
    }
    console.log(`✓ ${COMPLAINTS.length} complaints with full history`);

    // A moderation case: a resident reports an off-topic comment.
    const { data: target } = await admin.from('complaints').select('id').eq('title', 'Main gate lock broken, gate stays open at night').single();
    const neha = await as('neha');
    const { data: cm } = await neha
      .from('complaint_comments')
      .insert({ complaint_id: target.id, user_id: ids.neha, body: 'Check out cheap PG deals on my Instagram page!!' })
      .select('id')
      .single();
    const aarav = await as('aarav');
    await aarav.from('content_reports').insert({ reporter_id: ids.aarav, comment_id: cm.id, reason: 'Spam / advertisement, not related to the problem.' });
    console.log('✓ 1 open moderation report');
  }

  for (const c of Object.values(clients)) await c.auth.signOut();

  console.log('\nDemo accounts (password for all: ' + PASSWORD + ')');
  console.log('  Admin        admin@example.com');
  console.log('  Management   ravi.kumar@example.com · meera.nair@example.com · anil.desai@example.com');
  console.log('  Residents    aarav.sharma@example.com · priya.iyer@example.com · rohan.mehta@example.com (and more)');
  console.log('  Pending mgmt deepak.joshi@example.com (awaiting admin approval)');
}

main().catch((e) => die('Seed failed', e));
