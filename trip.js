// Trip plan for the map: days, route lines and sights. Hand-written; times and prices checked on 13-14 Dec 2026
// (Jorudan route search, Shikoku Kisen, Benesse Art Site, Okayama Castle, Korakuen, JR West, Naoshima town).
window.HUBS = [
  { name: "Okayama Station", jp: "岡山駅", lat: 34.66637, lng: 133.91859 },
  { name: "Kurashiki Station", jp: "倉敷駅", lat: 34.60207, lng: 133.76568 },
  { name: "Uno ferry pier", jp: "宇野港", lat: 34.49301, lng: 133.95226 },
  { name: "Miyanoura port", jp: "宮浦港", lat: 34.45699, lng: 133.97447 },
];

// Polylines: mode decides the style. Shinkansen and Uno Line are drawn through their stations (schematic).
window.ROUTES = [
  { mode: "rail", label: "Keikyu: Haneda T3 → Shinagawa", pts: [[35.54492, 139.76789], [35.56069, 139.72372], [35.62822, 139.73869]] },
  { mode: "shinkansen", label: "Nozomi: Shinagawa → Okayama (3 h 7 min)", pts: [
    [35.62822, 139.73869], [35.50681, 139.61694], [35.25583, 139.15556], [35.10361, 139.07744], [35.12634, 138.91116],
    [34.97161, 138.38856], [34.76974, 138.01484], [34.70343, 137.7344], [34.76281, 137.38165], [34.96897, 137.06066],
    [35.17069, 136.88164], [35.31583, 136.68556], [35.31472, 136.29], [34.98546, 135.75776], [34.73348, 135.50011],
    [34.70672, 135.19622], [34.66685, 134.96054], [34.82675, 134.69092], [34.8037, 134.4683], [34.66637, 133.91859]] },
  { mode: "rail", label: "JR Uno Minato Line / Ryobi express bus: Okayama → Uno (about 1 h)", pts: [[34.66637, 133.91859], [34.57665, 133.82586], [34.5208, 133.9055], [34.4945, 133.95388]] },
  { mode: "rail", label: "JR Sanyo Line: Okayama → Kurashiki (17 min)", pts: [[34.66637, 133.91859], [34.6337, 133.8366], [34.60207, 133.76568]] },
  { mode: "ferry", label: "Shikoku Kisen ferry: Uno → Miyanoura (20 min)", pts: [[34.49301, 133.95226], [34.4745, 133.96304], [34.45699, 133.97447]] },
  { mode: "ferry", label: "Passenger boat: Uno → Honmura", pts: [[34.49301, 133.95226], [34.47678, 133.97646], [34.46106, 133.99727]] },
];

// Sights. day: which plan day they belong to. hours: what applies on that day.
window.PLACES = [
  { id: "korakuen", day: 2, name: "Okayama Korakuen", jp: "岡山後楽園", lat: 34.668125, lng: 133.935139, kind: "garden",
    hours: "8:00–17:00 (last entry 16:45), open every day", price: "¥500 · ¥800 with Okayama Castle",
    note: "One of Japan's three great landscape gardens.", url: "https://okayama-korakuen.jp/" },
  { id: "castle", day: 2, name: "Okayama Castle", jp: "岡山城", lat: 34.6653, lng: 133.9361, kind: "sight",
    hours: "9:00–17:30 (last entry 17:00). Open Mon 28 Dec, closed 29–31 Dec", price: "¥500 · ¥800 with Korakuen",
    note: "The black 'Crow Castle', across the river from Korakuen.", url: "https://okayama-castle.jp/guide" },
  { id: "bikan", day: 2, name: "Kurashiki Bikan quarter (optional)", jp: "倉敷美観地区", lat: 34.59643, lng: 133.77088, kind: "sight",
    hours: "Streets always open; the Ohara Museum is closed on Mondays", price: "JR Okayama ⇄ Kurashiki ¥330 each way, 17 min",
    note: "Canal-side merchant quarter, 15 min walk from Kurashiki Station.", url: "https://www.ohara.or.jp/" },
  { id: "kibitsu", day: 2, name: "Kibitsu Shrine (optional)", jp: "吉備津神社", lat: 34.67067, lng: 133.85061, kind: "sight",
    hours: "Grounds open daily", price: "Free",
    note: "Long covered corridor; JR Kibi Line from Okayama to Kibitsu Station." },
  { id: "chichu", day: 3, name: "Chichu Art Museum", jp: "地中美術館", lat: 34.44778, lng: 133.98488, kind: "art",
    hours: "10:00–17:00 (last entry 16:00). Closed Mon 28 Dec", price: "¥2,500 online (weekday), timed tickets only",
    note: "Monet, Turrell, De Maria. Book a time slot in advance: no on-site sales when online sells out.", url: "https://benesse-artsite.jp/en/art/chichu.html" },
  { id: "leeufan", day: 3, name: "Lee Ufan Museum", jp: "李禹煥美術館", lat: 34.44909, lng: 133.9887, kind: "art",
    hours: "10:00–17:00 (last entry 16:30). Closed Mon 28 Dec", price: "¥1,200 online",
    note: "Tadao Ando building, 10 min walk from Chichu.", url: "https://benesse-artsite.jp/en/art/lee-ufan.html" },
  { id: "valley", day: 3, name: "Valley Gallery", jp: "ヴァレーギャラリー", lat: 34.4479, lng: 133.98943, kind: "art",
    hours: "9:30–16:00 (last entry 15:30), open 27–30 Dec", price: "Included in the Benesse House Museum ticket",
    note: "Kusama's Narcissus Garden in an Ando pavilion.", url: "https://benesse-artsite.jp/en/art/benessehouse-museum.html" },
  { id: "bhm", day: 3, name: "Benesse House Museum", jp: "ベネッセハウス ミュージアム", lat: 34.44523, lng: 133.99066, kind: "art",
    hours: "8:00–21:00 (last entry 20:00), open every day incl. Mon 28 Dec", price: "¥1,300 online",
    note: "Also the Hiroshi Sugimoto Gallery nearby (11:00–15:00).", url: "https://benesse-artsite.jp/en/art/benessehouse-museum.html" },
  { id: "yellow", day: 3, name: "Yellow Pumpkin (Kusama)", jp: "南瓜", lat: 34.44639, lng: 133.99565, kind: "art",
    hours: "Outdoor, always", price: "Free", note: "On the pier below Benesse House.", url: "https://benesse-artsite.jp/en/" },
  { id: "arthouse", day: 4, name: "Art House Project (Honmura)", jp: "家プロジェクト", lat: 34.46021, lng: 133.99747, kind: "art",
    hours: "10:00–16:30 with a midday break. Closed Mon 28 Dec; 'Kinza' closed until 1 Jan", price: "¥1,200 online for five houses; Minamidera separate",
    note: "Kadoya, Haisha, Ishibashi, Gokaisho, Go'o Shrine; Minamidera (Turrell) — reserve.", url: "https://benesse-artsite.jp/en/art/arthouse.html" },
  { id: "ando", day: 4, name: "ANDO MUSEUM", jp: "ANDO MUSEUM", lat: 34.4594, lng: 133.99702, kind: "art",
    hours: "10:00–16:30 with a 13:00–14:00 break. Closed Mon 28 Dec", price: "¥600 online", url: "https://benesse-artsite.jp/en/art/ando-museum.html" },
  { id: "nnmoa", day: 4, name: "Naoshima New Museum of Art", jp: "直島新美術館", lat: 34.4579, lng: 133.99874, kind: "art",
    hours: "10:00–16:30 (last entry 16:00). Closed Mon 28 Dec", price: "¥1,500 online",
    note: "Ando's newest museum (2025), Asian contemporary art.", url: "https://benesse-artsite.jp/en/art/nnmoa.html" },
  { id: "sento", day: 4, name: "Naoshima Bath I♥湯", jp: "直島銭湯", lat: 34.45835, lng: 133.97502, kind: "art",
    hours: "13:00–21:00. Closed Mon 28 Dec", price: "see site", note: "Ohtake Shinro's art bathhouse by Miyanoura port.", url: "https://benesse-artsite.jp/en/art/naoshimasento.html" },
  { id: "red", day: 4, name: "Red Pumpkin (Kusama)", jp: "赤かぼちゃ", lat: 34.45598, lng: 133.97382, kind: "art",
    hours: "Outdoor, always", price: "Free", note: "At Miyanoura port.", url: "https://benesse-artsite.jp/en/" },
];

// Plan days. view: [[s, w], [n, e]] to show on the map. stays: filter preset for "Stays for this night".
window.PLAN = {
  title: "Okayama & Naoshima · 27–30 Dec 2026",
  intro: "Okayama for two nights, Naoshima for one. Naoshima's museums are closed on Mondays, so Monday 28 Dec is the Okayama day and the island days are Tue 29 and Wed 30, when everything except Kinza and Ring of Fire is open.",
  days: [
    { n: 1, date: "Sun 27 Dec", title: "Haneda → Okayama", view: [[34.5, 133.7], [35.7, 139.9]],
      stays: { nights: "0", areas: ["Okayama", "Kurashiki"] },
      steps: [
        ["13:35", "Land at Haneda Terminal 3 (scheduled; recent arrivals 13:10–14:10). Allow 45–60 min for immigration and bags."],
        ["14:45–16:05", "Keikyu from Haneda T3 station to Shinagawa, 13 min (¥330)."],
        ["Nozomi", "Shinagawa → Okayama, about 3 h 7 min. Options: 15:19 → 18:25 (Nozomi 43), 15:37 → 18:46 (Nozomi 45), 16:19 → 19:26 (Nozomi 47), 16:37 → 19:46 (Nozomi 49)."],
        ["Book", "Nozomi is all-reserved 25 Dec – 5 Jan (no unreserved cars). Book seats now on smartEX / EX app or at a JR office. Hikari still has unreserved cars but takes ~4 h."],
        ["Evening", "Check in near Okayama Station."],
      ],
      cost: [["Keikyu Haneda T3 → Shinagawa", 330], ["Shinkansen Shinagawa → Okayama, reserved Nozomi (fare ¥10,670 + ¥7,300 peak-season express)", 17970]] },
    { n: 2, date: "Mon 28 Dec", title: "Okayama day", view: [[34.58, 133.74], [34.69, 133.95]],
      stays: { nights: "1", areas: ["Okayama", "Kurashiki"] },
      steps: [
        ["Morning", "Korakuen garden (opens 8:00), then across the river to Okayama Castle (opens 9:00; its last open day of the year)."],
        ["Afternoon", "Optional: Kurashiki Bikan quarter, 17 min by JR (¥330). The Ohara Museum is closed on Mondays; the canal streets are the draw."],
        ["Note", "Most museums in Okayama and on Naoshima close on Mondays. Benesse House Museum on Naoshima stays open."],
      ],
      cost: [["Korakuen + Okayama Castle combination ticket", 800], ["Optional: JR Okayama ⇄ Kurashiki return", 660]] },
    { n: 3, date: "Tue 29 Dec", title: "Okayama → Naoshima (Benesse area)", view: [[34.43, 133.9], [34.68, 134.02]],
      stays: { nights: "2", areas: ["Naoshima", "Uno port"] },
      steps: [
        ["08:10", "Ryobi express bus from Okayama Station east exit, stop 2 → Uno Station 09:02 (¥700). Or JR Uno Minato Line 07:40 → 08:25 (¥590)."],
        ["09:22", "Ferry Uno → Miyanoura 09:42 (¥370, 20 min, no reservations). Later sailings: 11:00, 12:15, 13:30 (fast boat), 14:25, 15:30, 16:30, 17:05, 18:53, 20:25."],
        ["Day", "Town bus to Tsutsuji-so (¥100), free Benesse shuttle to Chichu. Chichu (timed ticket), Lee Ufan, Valley Gallery, Benesse House Museum, Yellow Pumpkin."],
        ["Night", "Sleep on Naoshima, or by Uno port if the island is full (last ferry 20:25, last fast boat 22:30)."],
      ],
      cost: [["Ryobi bus Okayama → Uno", 700], ["Ferry Uno → Miyanoura", 370], ["Town bus, 2 rides", 200],
        ["Chichu (online, weekday)", 2500], ["Lee Ufan Museum", 1200], ["Benesse House Museum + Valley Gallery", 1300]] },
    { n: 4, date: "Wed 30 Dec", title: "Honmura, then onward", view: [[34.44, 133.9], [34.7, 134.02]],
      steps: [
        ["10:00", "Honmura: Art House Project (Kinza closed until 1 Jan), ANDO MUSEUM, Naoshima New Museum of Art."],
        ["13:00", "I♥湯 bathhouse opens; Red Pumpkin at Miyanoura port."],
        ["Ferry", "Miyanoura → Uno: 11:10, 12:45, 13:55 (fast boat), 14:55, 16:02, 16:35, 17:35, 19:02 (20 min, ¥370)."],
        ["Onward", "Uno → Okayama by JR (¥590) or bus (¥700), about 1 h. Example to Kyoto: Uno 12:41 → Okayama 13:29, Nozomi 96 13:40 → Kyoto 14:43 (¥9,270)."],
      ],
      cost: [["Art House Project (5 houses)", 1200], ["ANDO MUSEUM", 600], ["Naoshima New Museum of Art", 1500],
        ["Town bus", 100], ["Ferry Miyanoura → Uno", 370], ["Uno → Okayama (JR)", 590]] },
  ],
  notes: [
    "Prices are per person. Hotel prices on the map are per room per night for 2 adults, from Jalan on 13 Dec 2026.",
    "Ferries can't be booked; turn up 15–20 min early. Ferry tickets are sold at the Uno and Miyanoura terminals.",
    "Book Chichu and Minamidera time slots on benesse-artsite.jp before going.",
    "Jalan lists six stays on Naoshima; Benesse House, Naoshima Cottage and Quint House had nothing for 27–29 Dec. Many island minshuku aren't on Jalan.",
  ],
};
