/* RoomPulse dashboard — explainable room sensing + HCI study instrument.
 * Views: overview · insights (4 interface tiers) · signals · study · data
 * Tier 1 raw data · Tier 2 summary states · Tier 3 recommendation · Tier 4 recommendation + explanation
 */
(() => {
'use strict';
const {base: BASE, csrf: CSRF} = window.RP;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

// ======================================================================= i18n
const I18N = {
  en: {
    loading: 'Loading…', refresh: 'Refresh', logout: 'Log out', lang: 'বাংলা',
    'nav.overview': 'Overview', 'nav.insights': 'Room insights', 'nav.signals': 'Signals', 'nav.study': 'Study', 'nav.data': 'Data & devices',
    'tier.1': 'Raw data', 'tier.2': 'Summary', 'tier.3': 'Recommendation', 'tier.4': 'Explained',
    'sub': '{n} room(s), {on} online · updated {ago}',
    online: 'Online', offline: 'Offline', disabled: 'Disabled', noRoom: 'No room set', noData: 'No data yet',
    'ago.s': '{n}s ago', 'ago.m': '{n} min ago', 'ago.h': '{n} h ago', 'ago.d': '{n} d ago',
    'k.occupancy': 'Occupancy', 'k.air': 'Air quality', 'k.noise': 'Noise', 'k.comfort': 'Comfort',
    'occ.empty': 'Empty', 'occ.occupied': 'Occupied', 'occ.busy': 'Busy',
    'air.good': 'Good', 'air.moderate': 'Moderate', 'air.poor': 'Poor', 'air.danger': 'Danger', 'air.unknown': 'Learning…',
    'noise.quiet': 'Quiet', 'noise.moderate': 'Moderate', 'noise.loud': 'Loud',
    'comfort.good': 'Comfortable', 'comfort.fair': 'Fair', 'comfort.poor': 'Uncomfortable',
    people: '~{n} people', peopleOne: '~1 person', loudMin: 'Loud for {n} of the last 15 min',
    'rec.check_sensor': 'Check the sensor', 'recb.check_sensor': 'Some readings are missing or look faulty, so this room\'s status may be inaccurate.',
    'rec.gas_check': 'Possible gas or smoke: check the room now', 'recb.gas_check': 'The gas sensor is far above its normal level.',
    'rec.ventilate': 'Open a window or door for fresh air', 'recb.ventilate': 'Air quality is worse than this room\'s clean-air level.',
    'rec.reduce_noise': 'It is loud in here', 'recb.reduce_noise': 'Consider a quieter space for focused work.',
    'rec.unexpected_activity': 'Unexpected activity in an empty room', 'recb.unexpected_activity': 'This room is usually not this active at this hour.',
    'rec.crowded': 'Busy room, air getting stale', 'recb.crowded': 'Consider a short break or more ventilation.',
    'rec.routine_change': 'Different from the usual routine', 'recb.routine_change': 'The room does not match how it usually is at this hour.',
    'rec.all_good': 'The room is comfortable', 'recb.all_good': 'Air and noise are within this room\'s normal range.',
    why: 'Why am I seeing this?', confidence: 'Confidence', wasRight: 'Was this right?',
    'fb.correct': 'Correct', 'fb.wrong': 'Wrong', 'fb.normal': 'This is normal', 'fb.thanks': 'Thanks, saved.',
    'ev.motion': 'Motion in {value} of the last {of} minutes',
    'ev.sound_occ': 'Sound above the quiet level ({threshold}) in {value} of {of} minutes',
    'ev.wifi': '{value} devices on the WiFi; usually {baseline} are always there',
    'ev.mq135': 'Air sensor {value} vs this room\'s clean-air level {baseline} (×{ratio})',
    'ev.mq135_nobase': 'Air sensor {value} (no clean-air reference yet)',
    'ev.trend_up': 'rising by {n} per 10 min', 'ev.trend_down': 'falling by {n} per 10 min',
    'ev.mq2': 'Gas sensor peak {value} vs normal {baseline} (×{ratio})',
    'ev.sound': 'Typical sound peak {value} vs quiet level {baseline} (×{ratio})',
    'ev.anomaly': '{what} is {value} now; usually {usual} at this hour (last {days} days)',
    'what.activity': 'Motion (s/min)', 'what.noise': 'Sound', 'what.air': 'Air sensor',
    'ev.comfort': 'Comfort score {value}/100',
    'q.offline': 'Sensor offline for {minutes} min', 'q.no_recent_data': 'No data in the last 15 minutes',
    'q.gaps': '{percent}% of the last 15 minutes is missing', 'q.clock_estimated': 'Some times are estimated (board had no internet clock)',
    'q.sensor_fault': '{sensor} looks disconnected', 'q.no_wifi_scan': 'No WiFi device count from this board',
    'q.ok': 'Data is complete and up to date.', 'q.title': 'Data quality',
    'raw.title': 'Latest one-minute readings', 'raw.help': 'Values straight from the sensors (0–1023 scale unless noted).',
    'raw.time': 'Time', 'raw.motion': 'Motion (s)', 'raw.wifi': 'WiFi dev.',
    'ins.for': 'Room insights · {room}', 'ins.window': 'Based on the last {n} minutes, compared with this room\'s past {d} days.',
    'ins.none': 'No readings for this room in the last 15 minutes.',
    'signals.title': 'Signals', 'chart.gas': 'Gas & air quality', 'chart.gas.d': 'Average raw value per minute (0–1023), higher = more gas/pollution',
    'chart.sound': 'Sound level', 'chart.sound.d': 'Loudest moment in each minute', 'chart.motion': 'Motion', 'chart.motion.d': 'Seconds of PIR motion per minute',
    'chart.wifi': 'WiFi devices', 'chart.wifi.d': 'Phones/laptops on the room\'s WiFi (occupancy proxy)', 'chart.vib': 'Vibration', 'chart.vib.d': 'SW-420 events per minute',
    'logs.title': 'Live logs', 'logs.ingest': 'Server ingest & config', 'logs.readings': 'Readings',
    'study.new': 'New participant', 'study.code': 'Code', 'study.group': 'Group', 'study.lang': 'Language',
    'study.consent': 'Participant gave informed consent', 'study.create': 'Create & assign order',
    'study.how': 'Each participant sees all 4 interface tiers in a counter-balanced order (Latin square). After each tier they answer SUS, trust and understanding questions. Everything is logged with their code only.',
    'study.results': 'Results by interface tier', 'study.tier': 'Tier', 'study.trust': 'Trust', 'study.under': 'Understand.',
    'study.time': 'Time (s)', 'study.fb': 'Feedback ✓/✗/normal', 'study.why': '“Why?” opens',
    'study.participants': 'Participants', 'study.order': 'Tier order', 'study.progress': 'Progress',
    'study.run': 'Run session', 'study.done': 'Completed', 'study.exit': 'Exit study mode',
    'study.banner': 'Participant {code} · view {step} of {total}', 'study.bannerSub': 'Look at the room information, rate the insights, then press "{done}".',
    'study.next': 'I am done with this view', 'study.finished': 'Session complete. Thank you!',
    'q.sus': 'About this view (1/3): usability', 'q.trust': 'About this view (2/3): trust', 'q.under': 'About this view (3/3): understanding',
    'q.intro': 'Think only about the view you just used.', 'q.next': 'Next', 'q.finish': 'Save & continue', 'q.missing': 'Please answer every question.',
    'scale.disagree': 'Strongly disagree', 'scale.agree': 'Strongly agree',
    'note.title': 'Ground-truth note', 'note.room': 'Room', 'note.people': 'People in room', 'note.activity': 'Activity', 'note.note': 'Note', 'note.save': 'Save note',
    'note.help': 'Notes are timestamped now and appear as dashed markers on the charts, so you can label what really happened.',
    'devices.title': 'Devices', 'devices.help': 'New boards appear automatically after their first push. Set the room before the study starts.',
    'export.title': 'Export & API',
  },
  bn: {
    loading: 'লোড হচ্ছে…', refresh: 'রিফ্রেশ', logout: 'লগ আউট', lang: 'English',
    'nav.overview': 'সারসংক্ষেপ', 'nav.insights': 'রুমের অবস্থা', 'nav.signals': 'সিগন্যাল', 'nav.study': 'গবেষণা', 'nav.data': 'ডেটা ও ডিভাইস',
    'tier.1': 'কাঁচা ডেটা', 'tier.2': 'সারাংশ', 'tier.3': 'পরামর্শ', 'tier.4': 'ব্যাখ্যাসহ',
    'sub': '{n}টি রুম, {on}টি অনলাইন · আপডেট {ago}',
    online: 'অনলাইন', offline: 'অফলাইন', disabled: 'বন্ধ', noRoom: 'রুম নির্ধারিত নয়', noData: 'এখনও ডেটা নেই',
    'ago.s': '{n} সেকেন্ড আগে', 'ago.m': '{n} মিনিট আগে', 'ago.h': '{n} ঘণ্টা আগে', 'ago.d': '{n} দিন আগে',
    'k.occupancy': 'উপস্থিতি', 'k.air': 'বাতাসের মান', 'k.noise': 'শব্দ', 'k.comfort': 'আরাম',
    'occ.empty': 'খালি', 'occ.occupied': 'লোক আছে', 'occ.busy': 'ব্যস্ত',
    'air.good': 'ভালো', 'air.moderate': 'মাঝারি', 'air.poor': 'খারাপ', 'air.danger': 'বিপজ্জনক', 'air.unknown': 'শিখছে…',
    'noise.quiet': 'শান্ত', 'noise.moderate': 'মাঝারি', 'noise.loud': 'উচ্চ শব্দ',
    'comfort.good': 'আরামদায়ক', 'comfort.fair': 'মোটামুটি', 'comfort.poor': 'অস্বস্তিকর',
    people: 'প্রায় {n} জন', peopleOne: 'প্রায় ১ জন', loudMin: 'শেষ ১৫ মিনিটের {n} মিনিট উচ্চ শব্দ',
    'rec.check_sensor': 'সেন্সর পরীক্ষা করুন', 'recb.check_sensor': 'কিছু ডেটা নেই বা ভুল মনে হচ্ছে, তাই এই রুমের অবস্থা সঠিক নাও হতে পারে।',
    'rec.gas_check': 'গ্যাস বা ধোঁয়া থাকতে পারে: এখনই রুমটি দেখুন', 'recb.gas_check': 'গ্যাস সেন্সরের মান স্বাভাবিকের চেয়ে অনেক বেশি।',
    'rec.ventilate': 'তাজা বাতাসের জন্য জানালা বা দরজা খুলুন', 'recb.ventilate': 'বাতাসের মান এই রুমের পরিষ্কার বাতাসের মাত্রার চেয়ে খারাপ।',
    'rec.reduce_noise': 'এখানে অনেক শব্দ হচ্ছে', 'recb.reduce_noise': 'মনোযোগী কাজের জন্য শান্ত জায়গা বিবেচনা করুন।',
    'rec.unexpected_activity': 'খালি রুমে অপ্রত্যাশিত কার্যকলাপ', 'recb.unexpected_activity': 'এই সময়ে সাধারণত এখানে এত কার্যকলাপ হয় না।',
    'rec.crowded': 'রুমে ভিড়, বাতাস ভারী হচ্ছে', 'recb.crowded': 'ছোট বিরতি নিন বা বাতাস চলাচলের ব্যবস্থা করুন।',
    'rec.routine_change': 'স্বাভাবিক রুটিন থেকে আলাদা', 'recb.routine_change': 'এই সময়ের সাধারণ অবস্থার সাথে বর্তমান অবস্থা মিলছে না।',
    'rec.all_good': 'রুমটি আরামদায়ক', 'recb.all_good': 'বাতাস ও শব্দ এই রুমের স্বাভাবিক সীমার মধ্যে আছে।',
    why: 'আমি কেন এটা দেখছি?', confidence: 'নিশ্চয়তা', wasRight: 'এটা কি সঠিক?',
    'fb.correct': 'সঠিক', 'fb.wrong': 'ভুল', 'fb.normal': 'এটা স্বাভাবিক', 'fb.thanks': 'ধন্যবাদ, সংরক্ষিত হয়েছে।',
    'ev.motion': 'শেষ {of} মিনিটের মধ্যে {value} মিনিট নড়াচড়া',
    'ev.sound_occ': '{of} মিনিটের মধ্যে {value} মিনিট শব্দ শান্ত মাত্রার ({threshold}) বেশি',
    'ev.wifi': 'ওয়াইফাইতে {value}টি ডিভাইস; সাধারণত {baseline}টি সবসময় থাকে',
    'ev.mq135': 'বাতাস সেন্সর {value}, এই রুমের পরিষ্কার বাতাসের মাত্রা {baseline} (×{ratio})',
    'ev.mq135_nobase': 'বাতাস সেন্সর {value} (এখনও তুলনার মাত্রা নেই)',
    'ev.trend_up': 'প্রতি ১০ মিনিটে {n} বাড়ছে', 'ev.trend_down': 'প্রতি ১০ মিনিটে {n} কমছে',
    'ev.mq2': 'গ্যাস সেন্সর সর্বোচ্চ {value}, স্বাভাবিক {baseline} (×{ratio})',
    'ev.sound': 'সাধারণ শব্দ {value}, শান্ত মাত্রা {baseline} (×{ratio})',
    'ev.anomaly': '{what} এখন {value}; গত {days} দিনে এই সময়ে সাধারণত {usual}',
    'what.activity': 'নড়াচড়া (সেকেন্ড/মিনিট)', 'what.noise': 'শব্দ', 'what.air': 'বাতাস সেন্সর',
    'ev.comfort': 'আরাম স্কোর {value}/১০০',
    'q.offline': 'সেন্সর {minutes} মিনিট ধরে অফলাইন', 'q.no_recent_data': 'শেষ ১৫ মিনিটে কোনো ডেটা নেই',
    'q.gaps': 'শেষ ১৫ মিনিটের {percent}% ডেটা নেই', 'q.clock_estimated': 'কিছু সময় আনুমানিক (বোর্ডে ইন্টারনেট ঘড়ি ছিল না)',
    'q.sensor_fault': '{sensor} সংযোগ বিচ্ছিন্ন মনে হচ্ছে', 'q.no_wifi_scan': 'এই বোর্ড থেকে ওয়াইফাই ডিভাইসের সংখ্যা নেই',
    'q.ok': 'ডেটা সম্পূর্ণ ও হালনাগাদ।', 'q.title': 'ডেটার মান',
    'raw.title': 'সর্বশেষ এক-মিনিটের রিডিং', 'raw.help': 'সেন্সর থেকে সরাসরি মান (০–১০২৩ স্কেল, অন্যথা উল্লেখ না থাকলে)।',
    'raw.time': 'সময়', 'raw.motion': 'নড়াচড়া (সে.)', 'raw.wifi': 'ওয়াইফাই',
    'ins.for': 'রুমের অবস্থা · {room}', 'ins.window': 'শেষ {n} মিনিটের ডেটা, এই রুমের গত {d} দিনের সাথে তুলনা করে।',
    'ins.none': 'শেষ ১৫ মিনিটে এই রুমের কোনো রিডিং নেই।',
    'signals.title': 'সিগন্যাল', 'chart.gas': 'গ্যাস ও বাতাসের মান', 'chart.gas.d': 'প্রতি মিনিটের গড় মান (০–১০২৩), বেশি = বেশি গ্যাস/দূষণ',
    'chart.sound': 'শব্দের মাত্রা', 'chart.sound.d': 'প্রতি মিনিটের সর্বোচ্চ শব্দ', 'chart.motion': 'নড়াচড়া', 'chart.motion.d': 'প্রতি মিনিটে PIR নড়াচড়ার সেকেন্ড',
    'chart.wifi': 'ওয়াইফাই ডিভাইস', 'chart.wifi.d': 'রুমের ওয়াইফাইতে ফোন/ল্যাপটপ (উপস্থিতির ইঙ্গিত)', 'chart.vib': 'কম্পন', 'chart.vib.d': 'প্রতি মিনিটে SW-420 কম্পন',
    'logs.title': 'লাইভ লগ', 'logs.ingest': 'সার্ভার লগ', 'logs.readings': 'রিডিং',
    'study.new': 'নতুন অংশগ্রহণকারী', 'study.code': 'কোড', 'study.group': 'দল', 'study.lang': 'ভাষা',
    'study.consent': 'অংশগ্রহণকারী সম্মতি দিয়েছেন', 'study.create': 'তৈরি করুন',
    'study.how': 'প্রত্যেক অংশগ্রহণকারী ৪টি ইন্টারফেস ভিন্ন ক্রমে দেখবেন (ল্যাটিন স্কোয়ার)। প্রতিটির পরে SUS, আস্থা ও বোঝাপড়ার প্রশ্ন। শুধু কোড দিয়ে সব লগ হয়।',
    'study.results': 'ইন্টারফেস অনুযায়ী ফলাফল', 'study.tier': 'স্তর', 'study.trust': 'আস্থা', 'study.under': 'বোঝাপড়া',
    'study.time': 'সময় (সে.)', 'study.fb': 'মতামত ✓/✗/স্বাভাবিক', 'study.why': '“কেন?” খোলা',
    'study.participants': 'অংশগ্রহণকারী', 'study.order': 'স্তরের ক্রম', 'study.progress': 'অগ্রগতি',
    'study.run': 'সেশন শুরু', 'study.done': 'সম্পন্ন', 'study.exit': 'গবেষণা মোড বন্ধ',
    'study.banner': 'অংশগ্রহণকারী {code} · ভিউ {step}/{total}', 'study.bannerSub': 'রুমের তথ্য দেখুন, পরামর্শগুলো মূল্যায়ন করুন, তারপর "{done}" চাপুন।',
    'study.next': 'এই ভিউ দেখা শেষ', 'study.finished': 'সেশন সম্পন্ন। ধন্যবাদ!',
    'q.sus': 'এই ভিউ সম্পর্কে (১/৩): ব্যবহারযোগ্যতা', 'q.trust': 'এই ভিউ সম্পর্কে (২/৩): আস্থা', 'q.under': 'এই ভিউ সম্পর্কে (৩/৩): বোঝাপড়া',
    'q.intro': 'শুধু এইমাত্র ব্যবহার করা ভিউটির কথা ভাবুন।', 'q.next': 'পরবর্তী', 'q.finish': 'সংরক্ষণ করে এগিয়ে যান', 'q.missing': 'অনুগ্রহ করে সব প্রশ্নের উত্তর দিন।',
    'scale.disagree': 'সম্পূর্ণ অসম্মত', 'scale.agree': 'সম্পূর্ণ সম্মত',
    'note.title': 'বাস্তব অবস্থার নোট', 'note.room': 'রুম', 'note.people': 'রুমে কতজন', 'note.activity': 'কার্যকলাপ', 'note.note': 'নোট', 'note.save': 'নোট সংরক্ষণ',
    'note.help': 'নোট এখনকার সময়সহ সংরক্ষিত হয় এবং চার্টে দাগ হিসেবে দেখায়, যাতে আসলে কী ঘটেছে তা চিহ্নিত করা যায়।',
    'devices.title': 'ডিভাইস', 'devices.help': 'প্রথম ডেটা পাঠানোর পর নতুন বোর্ড নিজে থেকেই আসে। গবেষণা শুরুর আগে রুম নির্ধারণ করুন।',
    'export.title': 'এক্সপোর্ট ও API',
  },
};

const QUESTIONS = {
  sus: {scale: 5, en: [
    'I think that I would like to use this system frequently.', 'I found the system unnecessarily complex.',
    'I thought the system was easy to use.', 'I think that I would need the support of a technical person to be able to use this system.',
    'I found the various functions in this system were well integrated.', 'I thought there was too much inconsistency in this system.',
    'I would imagine that most people would learn to use this system very quickly.', 'I found the system very cumbersome to use.',
    'I felt very confident using the system.', 'I needed to learn a lot of things before I could get going with this system.'],
  bn: [
    'আমি মনে করি এই সিস্টেমটি আমি প্রায়ই ব্যবহার করতে চাইব।', 'সিস্টেমটি অপ্রয়োজনীয়ভাবে জটিল মনে হয়েছে।',
    'সিস্টেমটি ব্যবহার করা সহজ মনে হয়েছে।', 'এই সিস্টেম ব্যবহারে আমার একজন প্রযুক্তিবিদের সাহায্য লাগবে।',
    'সিস্টেমের বিভিন্ন অংশ ভালোভাবে একসাথে কাজ করে।', 'সিস্টেমে অনেক অসামঞ্জস্য আছে বলে মনে হয়েছে।',
    'আমার মনে হয় বেশিরভাগ মানুষ খুব দ্রুত এটি ব্যবহার করা শিখে যাবে।', 'সিস্টেমটি ব্যবহার করা খুব ঝামেলার মনে হয়েছে।',
    'সিস্টেমটি ব্যবহারে আমি খুব আত্মবিশ্বাসী ছিলাম।', 'এই সিস্টেম ব্যবহার শুরুর আগে আমাকে অনেক কিছু শিখতে হয়েছে।']},
  trust: {scale: 7, en: [
    'I am confident in the information the system gives.', 'The system\'s information is reliable.', 'I can depend on the system.',
    'I trust the system.', 'The system is deceptive.', 'I am suspicious of the system\'s information.'],
  bn: [
    'সিস্টেমের দেওয়া তথ্যে আমি আত্মবিশ্বাসী।', 'সিস্টেমের তথ্য নির্ভরযোগ্য।', 'আমি সিস্টেমের উপর নির্ভর করতে পারি।',
    'আমি সিস্টেমটিকে বিশ্বাস করি।', 'সিস্টেমটি বিভ্রান্তিকর।', 'সিস্টেমের তথ্য নিয়ে আমার সন্দেহ আছে।']},
  understanding: {scale: 7, en: [
    'I understand why the system shows this information.', 'I could explain the room\'s current state to someone else.',
    'I know what action, if any, I should take.'],
  bn: [
    'সিস্টেম কেন এই তথ্য দেখাচ্ছে তা আমি বুঝি।', 'রুমের বর্তমান অবস্থা আমি অন্য কাউকে বুঝিয়ে বলতে পারব।',
    'আমার কী করা উচিত (যদি কিছু থাকে) তা আমি জানি।']},
};

let lang = localStorage.getItem('rp.lang') || 'en';
const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const num = v => lang === 'bn' ? String(v).replace(/\d/g, d => BN_DIGITS[d]) : String(v);
function t(key, p = {}) {
  const s = I18N[lang][key] ?? I18N.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => p[k] === undefined || p[k] === null ? '—' : esc(typeof p[k] === 'number' ? num(p[k]) : p[k]));
}
function applyI18n() {
  document.documentElement.lang = lang;
  document.body.classList.toggle('bn', lang === 'bn');
  $$('[data-i18n]').forEach(el => { el.textContent = I18N[lang][el.dataset.i18n] ?? I18N.en[el.dataset.i18n] ?? ''; });
  $('#langBtn').textContent = t('lang');
}
const ago = s => s < 60 ? t('ago.s', {n: s}) : s < 3600 ? t('ago.m', {n: Math.floor(s / 60)}) : s < 86400 ? t('ago.h', {n: Math.floor(s / 3600)}) : t('ago.d', {n: Math.floor(s / 86400)});

// ======================================================================= state & api
const S = {
  view: 'overview', device: '', minutes: 360, tier: +(localStorage.getItem('rp.tier') || 4),
  summary: null, rooms: [], insight: null, readings: [], ingestRows: [], logTab: 'ingest', updatedAt: 0,
  study: null, participant: null, tierStartedAt: 0, feedbackGiven: {},
};

async function call(method, path, body) {
  const res = await fetch(BASE + '/' + path, {
    method, credentials: 'same-origin', keepalive: method !== 'GET' && JSON.stringify(body || {}).length < 60000,
    headers: {'Accept': 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': CSRF},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 || res.status === 419) { location.reload(); throw new Error('auth'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.message || res.statusText), {data, status: res.status});
  return data;
}
const get = path => call('GET', 'data/' + path);

// ---- interaction log (study instrumentation), flushed in batches
const queue = [];
function log(event, target = null, payload = null) {
  queue.push({event, target, payload, tier: currentTier(), participant_code: S.participant?.code ?? null, client_ms: Date.now()});
  if (queue.length >= 25) flush();
}
function flush() {
  if (!queue.length) return;
  const events = queue.splice(0, queue.length);
  call('POST', 'study/events', {events}).catch(() => queue.unshift(...events));
}
setInterval(flush, 5000);
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { log(document.hidden ? 'hidden' : 'visible'); if (document.hidden) flush(); });

const currentTier = () => S.participant ? S.participant.tier_order[S.participant.current_step] : S.tier;

// ======================================================================= views
function setView(v) {
  S.view = v;
  $$('.app-nav button').forEach(b => b.setAttribute('aria-selected', b.dataset.view === v));
  $$('.view').forEach(s => s.classList.toggle('active', s.id === 'view-' + v));
  log('view', v);
  if (v === 'insights') loadInsight();
  if (v === 'signals') { loadSeries(); loadLogs(); }
  if (v === 'study') loadStudy();
}
$$('.app-nav button').forEach(b => b.onclick = () => setView(b.dataset.view));

// ======================================================================= overview
const ICON = {
  occupancy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.8-3.2 3-5 5.5-5s4.7 1.8 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 14.3c2.3.2 4 1.8 4.6 4.7"/></svg>',
  air: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h15a3 3 0 1 1-3 3"/><path d="M3 16h7"/></svg>',
  noise: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
};
const SEV_ICON = {critical: '⛔', warning: '⚠️', info: 'ℹ️', ok: '✅'};

function chip(kind, level, label) {
  return `<span class="chip lv-${esc(level)}" title="${esc(t('k.' + kind))}">${ICON[kind] || ''}<span>${label}</span></span>`;
}
function occLabel(o) {
  if (!o) return '—';
  let s = t('occ.' + o.state);
  if (o.state !== 'empty') s += ' · ' + (o.people_estimate > 1 ? t('people', {n: o.people_estimate}) : t('peopleOne'));
  return s;
}

function renderOverview() {
  const now = Math.floor(Date.now() / 1000);
  const devs = S.summary?.devices || [];
  $('#rooms').innerHTML = devs.map(d => {
    const ins = S.rooms.find(r => r.device_id === d.device_id);
    const st = ins?.states || {};
    const status = !d.enabled ? ['var(--annot)', t('disabled')] : d.online ? ['var(--good)', t('online')] : ['var(--crit)', t('offline')];
    const top = ins?.recommendations?.[0];
    const c = st.comfort;
    const ring = c ? `<div class="ring" style="--p:${c.score};--ring:var(--${c.level === 'good' ? 'good' : c.level === 'fair' ? 'warn' : 'crit'})" title="${esc(t('k.comfort'))}"><span>${num(c.score)}</span></div>` : '';
    return `<article class="card room" tabindex="0" role="button" data-id="${esc(d.device_id)}" aria-label="${esc(d.room || d.name || d.device_id)}">
      <div class="room-head"><div><div class="room-title">${esc(d.room || t('noRoom'))}</div>
        <div class="room-sub">${esc(d.name || d.device_id)} · <span class="badge" style="padding:0 7px"><span class="dot" style="background:${status[0]}"></span>${status[1]}</span>
        ${d.last_seen_unix ? ' · ' + ago(now - d.last_seen_unix) : ''}</div></div>${ring}</div>
      ${st.occupancy ? `<div class="chips">${chip('occupancy', st.occupancy.state, occLabel(st.occupancy))}${chip('air', st.air.level, t('air.' + st.air.level))}${chip('noise', st.noise.level, t('noise.' + st.noise.level))}</div>`
        : `<div class="muted">${t('noData')}</div>`}
      ${top ? `<div class="room-rec"><span aria-hidden="true">${SEV_ICON[top.severity]}</span><span>${t('rec.' + top.code)}</span></div>` : ''}
    </article>`;
  }).join('') || `<div class="card">${t('noData')}</div>`;
  $$('.room').forEach(el => {
    const open = () => { S.device = el.dataset.id; syncDeviceSelect(); log('open_room', S.device); setView('insights'); };
    el.onclick = open;
    el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
  });
}

// ======================================================================= insights (4 tiers)
async function loadInsight() {
  if (!S.device) return;
  S.insight = await get('insights?device=' + encodeURIComponent(S.device));
  if (currentTier() === 1) {
    const t1 = Math.floor(Date.now() / 1000);
    S.rawRows = (await get(`readings?device=${encodeURIComponent(S.device)}&from=${t1 - 900}&to=${t1}`)).rows || [];
  }
  renderInsight();
}

function ratioBar(value, baseline) {
  if (baseline == null || value == null) return '';
  const max = Math.max(value, baseline) * 1.25 || 1;
  return `<div class="cmp" aria-hidden="true"><span>0</span><span class="bar"><i style="width:${(value / max * 100).toFixed(1)}%"></i><b style="left:${(baseline / max * 100).toFixed(1)}%"></b></span><span>${num(Math.round(max))}</span></div>`;
}

function evidenceText(e) {
  if (e.code && e.z !== undefined) {
    const kind = e.code.split('_')[0];
    return t('ev.anomaly', {what: t('what.' + kind), value: e.value, usual: e.usual, days: e.days}) + ratioBar(e.value, e.usual);
  }
  if (e.code) return t('q.' + e.code, e.params || {});
  switch (e.signal) {
    case 'motion': return t('ev.motion', e);
    case 'sound':
      return e.threshold !== undefined ? t('ev.sound_occ', e) : t('ev.sound', e) + ratioBar(e.value, e.baseline);
    case 'wifi': return t('ev.wifi', e);
    case 'mq135': {
      let s = e.baseline ? t('ev.mq135', e) : t('ev.mq135_nobase', e);
      if (e.trend_per_10min) s += ', ' + t(e.trend_per_10min > 0 ? 'ev.trend_up' : 'ev.trend_down', {n: Math.abs(e.trend_per_10min)});
      return s + ratioBar(e.value, e.baseline);
    }
    case 'mq2': return t('ev.mq2', e) + ratioBar(e.value, e.baseline);
    case 'comfort': return t('ev.comfort', e);
    default: return esc(JSON.stringify(e));
  }
}

function confMeter(c) {
  return `<span class="conf" title="${esc(t('confidence'))}">${t('confidence')} <span class="meter"><i style="width:${Math.round(c * 100)}%"></i></span> ${num(Math.round(c * 100))}%</span>`;
}

function qualityBanner(q) {
  const issues = q.issues || [];
  if (!issues.length) return `<div class="quality ok">✅ <div><b>${t('q.title')}:</b> ${t('q.ok')}</div></div>`;
  return `<div class="quality" role="status">⚠️ <div><b>${t('q.title')}:</b> ${issues.map(i => t('q.' + i.code, i.params)).join(' · ')}</div></div>`;
}

function renderInsight() {
  const ins = S.insight, tier = currentTier();
  $$('#tierSeg button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.tier === tier));
  const dev = S.summary?.devices.find(d => d.device_id === S.device);
  $('#insTitle').textContent = t('ins.for', {room: dev?.room || dev?.name || S.device}).replace(/&amp;/g, '&');
  if (!ins) { $('#insBody').innerHTML = ''; return; }
  const st = ins.states || {};
  const windowLine = `<p class="muted" style="margin:0 0 12px">${t('ins.window', {n: ins.window_min, d: ins.baseline.days})}</p>`;

  if (tier === 1) {
    const rows = [...(S.rawRows || [])].reverse();
    $('#insBody').innerHTML = `<div class="card"><h3 style="margin-top:0">${t('raw.title')}</h3><p class="muted">${t('raw.help')}</p>
      <div class="tablewrap"><table><thead><tr><th>${t('raw.time')}</th><th class="n">MQ-2</th><th class="n">MQ-135</th><th class="n">Sound max</th><th class="n">${t('raw.motion')}</th><th class="n">Vib</th><th class="n">${t('raw.wifi')}</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td>${new Date(r.ts_unix * 1000).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}</td><td class="n">${r.mq2_avg ?? '—'}</td><td class="n">${r.mq135_avg ?? '—'}</td><td class="n">${r.sound_max ?? '—'}</td><td class="n">${r.motion_s ?? '—'}</td><td class="n">${r.vib_events ?? '—'}</td><td class="n">${r.wifi_devices ?? '—'}</td></tr>`).join('')
        || `<tr><td colspan="7" class="muted">${t('ins.none')}</td></tr>`}</tbody></table></div></div>`;
    return;
  }

  if (!st.occupancy) { $('#insBody').innerHTML = (tier === 4 ? qualityBanner(ins.quality) : '') + `<div class="card muted">${t('ins.none')}</div>`; return; }

  const states = `<div class="states">
    <div class="card state"><div class="k">${t('k.occupancy')}</div><div class="v lv-${st.occupancy.state}">${t('occ.' + st.occupancy.state)}</div><div class="m">${st.occupancy.state !== 'empty' ? occLabel(st.occupancy).split(' · ')[1] : '&nbsp;'}</div></div>
    <div class="card state"><div class="k">${t('k.air')}</div><div class="v lv-${st.air.level}">${t('air.' + st.air.level)}</div><div class="m">&nbsp;</div></div>
    <div class="card state"><div class="k">${t('k.noise')}</div><div class="v lv-${st.noise.level}">${t('noise.' + st.noise.level)}</div><div class="m">${st.noise.loud_minutes ? t('loudMin', {n: st.noise.loud_minutes}) : '&nbsp;'}</div></div>
    <div class="card state"><div class="k">${t('k.comfort')}</div><div class="v lv-${st.comfort.level}">${num(st.comfort.score)}<span style="font-size:14px;color:var(--ink2)">/${num(100)}</span></div><div class="m">${t('comfort.' + st.comfort.level)}</div></div>
  </div>`;

  if (tier === 2) { $('#insBody').innerHTML = windowLine + states; return; }

  const recs = (ins.recommendations || []).map((r, i) => {
    const key = `${ins.device_id}:${r.code}:${Math.floor(ins.at / 900)}`;
    const given = S.feedbackGiven[key];
    const explained = tier === 4;
    return `<div class="card rec ${r.severity}" data-i="${i}">
      <div class="rec-title"><span aria-hidden="true">${SEV_ICON[r.severity]}</span>${t('rec.' + r.code)}${explained ? `<span style="margin-left:auto">${confMeter(r.confidence)}</span>` : ''}</div>
      <div class="rec-body">${t('recb.' + r.code)}</div>
      ${explained ? `<details class="why" data-code="${esc(r.code)}"><summary>${t('why')}</summary><ul>${r.evidence.map(e => `<li>${evidenceText(e)}</li>`).join('')}</ul></details>` : ''}
      <div class="fb" data-key="${esc(key)}">${t('wasRight')}
        ${['correct', 'wrong', 'normal'].map(v => `<button type="button" data-v="${v}" aria-pressed="${given === v}">${t('fb.' + v)}</button>`).join('')}
        <span class="ok" aria-live="polite">${given ? t('fb.thanks') : ''}</span></div>
    </div>`;
  }).join('');

  $('#insBody').innerHTML = (tier === 4 ? windowLine + qualityBanner(ins.quality) : '') + (tier === 4 ? states : '') + `<div class="recs">${recs}</div>`;

  $$('#insBody details.why').forEach(d => d.addEventListener('toggle', () => log(d.open ? 'explain_open' : 'explain_close', d.dataset.code)));
  $$('#insBody .fb button').forEach(b => b.onclick = async () => {
    const wrap = b.closest('.fb'), rec = ins.recommendations[+b.closest('.rec').dataset.i];
    S.feedbackGiven[wrap.dataset.key] = b.dataset.v;
    wrap.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    log('feedback', rec.code, {verdict: b.dataset.v});
    await call('POST', 'study/feedback', {device_id: ins.device_id, insight_code: rec.code, severity: rec.severity,
      confidence: rec.confidence, verdict: b.dataset.v, tier: currentTier(), participant_code: S.participant?.code ?? null,
      snapshot: {at: ins.at, states: ins.states, recommendation: rec, quality: ins.quality}});
    wrap.querySelector('.ok').textContent = t('fb.thanks');
  });
}

$$('#tierSeg button').forEach(b => b.onclick = () => {
  S.tier = +b.dataset.tier; localStorage.setItem('rp.tier', S.tier); log('tier_switch', String(S.tier)); loadInsight();
});

// ======================================================================= signals (charts, KPIs, logs)
let chartSeq = 0;
const fmtT = (ts, long) => new Date(ts * 1000).toLocaleString([], long ? {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'} : {hour: '2-digit', minute: '2-digit'});
const fmtFull = ts => new Date(ts * 1000).toLocaleString([], {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit'});
function niceMax(v, min) { v = Math.max(v, min); const p = Math.pow(10, Math.floor(Math.log10(v))); return Math.ceil(v / p) * p; }

function drawChart(el, opt) {
  const W = el.clientWidth || 360, H = 185, L = 38, R = 14, T = 12, B = 24, long = opt.t1 - opt.t0 > 86400;
  const x = v => L + (v - opt.t0) / (opt.t1 - opt.t0) * (W - L - R);
  const y = v => H - B - v / opt.yMax * (H - T - B);
  if (!opt.series.some(s => s.pts.length)) { el.innerHTML = '<div class="empty">No data in this time range</div>'; return; }
  const uid = ++chartSeq;
  let defs = '<defs>';
  opt.series.forEach((s, i) => { defs += `<linearGradient id="g${uid}_${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${s.color}" stop-opacity="0.24"/><stop offset="100%" stop-color="${s.color}" stop-opacity="0.01"/></linearGradient>`; });
  defs += '</defs>';
  let g = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(opt.label)}">${defs}`;
  for (let i = 0; i <= 3; i++) { const v = opt.yMax * i / 3, yy = y(v); g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="${css('--grid')}" stroke-dasharray="${i ? '3 3' : ''}"/><text x="${L - 6}" y="${yy + 4}" text-anchor="end">${opt.fmt(v)}</text>`; }
  for (let i = 0; i <= 3; i++) { const ts = opt.t0 + (opt.t1 - opt.t0) * i / 3; g += `<text x="${x(ts)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === 3 ? 'end' : 'middle'}">${fmtT(ts, long)}</text>`; }
  (opt.annotations || []).forEach(a => { const xx = x(a.ts_unix); if (xx >= L && xx <= W - R) g += `<line x1="${xx}" x2="${xx}" y1="${T}" y2="${H - B}" stroke="${css('--annot')}" stroke-dasharray="3 3"/>`; });
  const slot = (W - L - R) / ((opt.t1 - opt.t0) / 60);
  opt.series.forEach((s, si) => {
    if (opt.kind === 'bar' && slot >= 2) {
      const bw = Math.max(2, slot - (slot > 4 ? 2 : 0));
      s.pts.forEach(([ts, v]) => {
        if (v <= 0) { g += `<circle cx="${x(ts)}" cy="${H - B}" r="1.8" fill="${css('--annot')}" opacity="0.55"/>`; return; }
        const x0 = x(ts) - bw / 2, y0 = y(v), r = Math.min(4, bw / 2, H - B - y0);
        g += `<path d="M${x0},${H - B}V${y0 + r}Q${x0},${y0} ${x0 + r},${y0}H${x0 + bw - r}Q${x0 + bw},${y0} ${x0 + bw},${y0 + r}V${H - B}Z" fill="${s.color}"/>`;
      });
    } else {
      const segs = []; let cur = [];
      s.pts.forEach(([ts, v]) => { if (cur.length && ts - cur[cur.length - 1][0] > opt.gap) { segs.push(cur); cur = []; } cur.push([ts, v]); });
      if (cur.length) segs.push(cur);
      segs.forEach(seg => {
        if (seg.length >= 2) {
          let d = '', area = '';
          seg.forEach(([ts, v], idx) => {
            const px = x(ts), py = y(v);
            if (opt.kind === 'step' && idx > 0) { d += `H${px}`; area += `H${px}`; }
            d += `${idx === 0 ? 'M' : 'L'}${px},${py}`;
            area += `${idx === 0 ? `M${px},${H - B}L` : 'L'}${px},${py}`;
          });
          area += `L${x(seg[seg.length - 1][0])},${H - B}Z`;
          g += `<path d="${area}" fill="url(#g${uid}_${si})"/><path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
        }
        if (seg.length === 1 || s.pts.length <= 45) seg.forEach(([ts, v]) => { g += `<circle cx="${x(ts)}" cy="${y(v)}" r="${seg.length === 1 ? 4.5 : 2.8}" fill="${s.color}" stroke="${css('--surface')}" stroke-width="1.5"/>`; });
      });
    }
  });
  g += `<g class="hover" style="display:none"><line class="hx" y1="${T}" y2="${H - B}" stroke="${css('--ink2')}" stroke-dasharray="2 2"/>`;
  opt.series.forEach((s, i) => g += `<circle class="hd${i}" r="4.5" fill="${s.color}" stroke="${css('--surface')}" stroke-width="2"/>`);
  g += `</g><rect x="${L}" y="0" width="${W - L - R}" height="${H}" fill="transparent" class="hit"/></svg><div class="tip"></div>`;
  el.innerHTML = g;
  const svg = el.querySelector('svg'), tip = el.querySelector('.tip'), hov = el.querySelector('.hover');
  const allT = [...new Set(opt.series.flatMap(s => s.pts.map(p => p[0])))].sort((a, b) => a - b);
  const maps = opt.series.map(s => new Map(s.pts));
  el.querySelector('.hit').addEventListener('mousemove', e => {
    const r = svg.getBoundingClientRect(), mx = (e.clientX - r.left) * W / r.width;
    const tt = opt.t0 + (mx - L) / (W - L - R) * (opt.t1 - opt.t0);
    let lo = 0, hi = allT.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; allT[m] < tt ? lo = m : hi = m; }
    const best = Math.abs(allT[lo] - tt) < Math.abs(allT[hi] - tt) ? allT[lo] : allT[hi];
    hov.style.display = ''; hov.querySelector('.hx').setAttribute('x1', x(best)); hov.querySelector('.hx').setAttribute('x2', x(best));
    let html = `<div style="color:${css('--ink2')};margin-bottom:3px">${fmtT(best, true)}</div>`;
    opt.series.forEach((s, i) => {
      const v = maps[i].get(best), c = hov.querySelector('.hd' + i);
      if (v !== undefined) { c.style.display = ''; c.setAttribute('cx', x(best)); c.setAttribute('cy', y(v)); html += `<div><span class="dot" style="background:${s.color}"></span> ${s.name} <b>${opt.fmt(v, true)}</b></div>`; } else c.style.display = 'none';
    });
    (opt.annotations || []).filter(a => Math.abs(a.ts_unix - best) < Math.max(90, (opt.t1 - opt.t0) / 80))
      .forEach(a => html += `<div style="color:${css('--ink2')};margin-top:3px">Note: ${esc([a.people !== null ? a.people + ' people' : '', a.activity, a.note].filter(Boolean).join(' · '))}</div>`);
    tip.innerHTML = html; tip.style.display = 'block';
    tip.style.left = Math.max(0, Math.min(x(best) * r.width / W + 12, r.width - tip.offsetWidth)) + 'px'; tip.style.top = '4px';
  });
  el.querySelector('.hit').addEventListener('mouseleave', () => { hov.style.display = 'none'; tip.style.display = 'none'; });
}

function renderKpis() {
  const cur = S.summary?.devices?.find(d => d.device_id === S.device), l = cur?.latest, sc = cur?.scan;
  if (!cur || !l) { $('#kpis').innerHTML = ''; return; }
  $('#kpis').innerHTML = `
    <div class="card kpi"><div class="k">MQ-2 Gas</div><div class="v">${l.mq2_avg}</div><div class="m">Peak ${l.mq2_max ?? '—'} · Base ${cur.mq2_base ?? '—'}</div></div>
    <div class="card kpi"><div class="k">MQ-135 Air</div><div class="v">${l.mq135_avg}</div><div class="m">Peak ${l.mq135_max ?? '—'} · Base ${cur.mq135_base ?? '—'}</div></div>
    <div class="card kpi"><div class="k">Sound Peak</div><div class="v">${l.sound_max ?? '—'}</div><div class="m">Avg ${l.sound_avg ?? '—'}</div></div>
    <div class="card kpi"><div class="k">Motion / Vib</div><div class="v">${l.motion_s ?? 0}s</div><div class="m">${l.motion_events ?? 0} motion · ${l.vib_events ?? 0} vib</div></div>
    <div class="card kpi"><div class="k">WiFi Occupancy</div><div class="v">${sc ? sc.people_devices : (l.wifi_devices ?? '—')}</div><div class="m">RSSI ${cur.last_rssi ?? '—'} dBm</div></div>`;
}

function renderLogs() {
  const f = $('#logFilter').value;
  const rows = S.ingestRows.filter(r => f === 'all' ? true : f === 'ok' ? r.status >= 200 && r.status < 300 : r.status >= 400);
  $('#ingestLogs tbody').innerHTML = rows.map(r => {
    const cls = r.status >= 200 && r.status < 300 ? 'ok' : r.status >= 500 ? 'err' : 'warn';
    const ts = r.created_at ? new Date(r.created_at).toLocaleString([], {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit'}) : '—';
    return `<tr><td>${esc(ts)}</td><td><code>${esc(r.device_id || '—')}</code></td><td>${esc(r.ip || '—')}</td><td><span class="pill ${cls}">${r.status}</span></td><td class="n">${r.records ?? 0}</td><td>${esc(r.message || 'OK')}</td></tr>`;
  }).join('') || '<tr><td colspan="6" style="text-align:center;color:var(--ink2);padding:20px">No ingest logs yet</td></tr>';
  $('#readingsLogs tbody').innerHTML = [...S.readings].reverse().slice(0, 100).map(r => `<tr><td>${fmtFull(r.ts_unix)}</td><td>${esc(r.time_source || '—')}</td>
    <td class="n">${r.mq2_avg ?? '—'} / ${r.mq2_max ?? '—'}</td><td class="n">${r.mq135_avg ?? '—'} / ${r.mq135_max ?? '—'}</td><td class="n">${r.sound_avg ?? '—'} / ${r.sound_max ?? '—'}</td>
    <td class="n">${r.motion_events ?? 0} (${r.motion_s ?? 0}s)</td><td class="n">${r.vib_events ?? 0}</td><td class="n">${r.wifi_devices ?? '—'}</td><td class="n">${r.rssi ?? '—'}</td></tr>`).join('')
    || '<tr><td colspan="9" style="text-align:center;color:var(--ink2);padding:20px">No readings in this time range</td></tr>';
}
async function loadLogs() { S.ingestRows = (await get('ingest-log?limit=150')).rows || []; renderLogs(); }

async function loadSeries() {
  if (!S.device) return;
  const t1 = Math.floor(Date.now() / 1000), t0 = t1 - S.minutes * 60;
  const q = `device=${encodeURIComponent(S.device)}&from=${t0}&to=${t1}`;
  const [d, a] = await Promise.all([get(`readings?${q}&limit=100000`), get(`annotations?from=${t0}&to=${t1}`)]);
  const rows = d.rows || [], an = a.rows || [], gap = 900, n = v => Math.round(v);
  S.readings = rows;
  const pts = (k, min = -Infinity) => rows.filter(r => r[k] !== null && Number(r[k]) >= min).map(r => [Number(r.ts_unix), Number(r[k])]);
  drawChart($('#c-gas'), {label: 'Gas', t0, t1, kind: 'line', gap, annotations: an, yMax: 1023, fmt: n, series: [
    {name: 'MQ-2', color: css('--s1'), pts: pts('mq2_avg')}, {name: 'MQ-135', color: css('--s2'), pts: pts('mq135_avg')}]});
  const snd = pts('sound_max', 0);
  drawChart($('#c-sound'), {label: 'Sound', t0, t1, kind: 'line', gap, annotations: an, fmt: n, yMax: niceMax(Math.max(0, ...snd.map(p => p[1])), 50), series: [{name: 'Peak', color: css('--s1'), pts: snd}]});
  drawChart($('#c-motion'), {label: 'Motion', t0, t1, kind: 'bar', gap, annotations: an, yMax: 60, fmt: (v, tip) => tip ? n(v) + ' s' : n(v), series: [{name: 'Motion', color: css('--s1'), pts: pts('motion_s', 0)}]});
  const wifi = pts('wifi_devices', 0);
  drawChart($('#c-wifi'), {label: 'WiFi devices', t0, t1, kind: 'step', gap: 900, annotations: an, fmt: n, yMax: niceMax(Math.max(0, ...wifi.map(p => p[1])) + 1, 3), series: [{name: 'Devices', color: css('--s3'), pts: wifi}]});
  const vib = pts('vib_events', 0);
  drawChart($('#c-vib'), {label: 'Vibration', t0, t1, kind: 'bar', gap, annotations: an, fmt: n, yMax: niceMax(Math.max(0, ...vib.map(p => p[1])), 3), series: [{name: 'Events', color: css('--s2'), pts: vib}]});
  $('#exReadings').href = `${BASE}/data/readings?format=csv&${q}`;
  $('#exScans').href = `${BASE}/data/wifi-scans?format=csv&${q}`;
  renderKpis(); renderLogs();
}

$$('#range button').forEach(b => b.onclick = () => { $$('#range button').forEach(x => x.setAttribute('aria-pressed', x === b)); S.minutes = +b.dataset.m; loadSeries(); });
$$('#logTabs button').forEach(b => b.onclick = () => {
  S.logTab = b.dataset.tab; $$('#logTabs button').forEach(x => x.setAttribute('aria-pressed', x === b));
  $('#panel-ingest').style.display = S.logTab === 'ingest' ? '' : 'none'; $('#panel-readings').style.display = S.logTab === 'readings' ? '' : 'none';
});
$('#logFilter').onchange = renderLogs;

// ======================================================================= summary, devices, notes
function syncDeviceSelect() {
  const devs = S.summary?.devices || [];
  if (!S.device && devs.length) S.device = devs[0].device_id;
  $('#device').innerHTML = devs.map(d => `<option value="${esc(d.device_id)}" ${d.device_id === S.device ? 'selected' : ''}>${esc(d.room || d.name || d.device_id)}</option>`).join('');
  const cur = devs.find(d => d.device_id === S.device);
  $('#devname').textContent = cur ? '— ' + (cur.room || cur.name || cur.device_id) : '';
  if (cur && !$('#noteRoom').value) $('#noteRoom').value = cur.room || '';
}

function renderDevices() {
  const s = S.summary, now = s.server_time;
  $('#devices tbody').innerHTML = s.devices.map(d => `<tr data-id="${esc(d.device_id)}">
    <td><code>${esc(d.device_id)}</code></td><td><input class="f-name" value="${esc(d.name)}" aria-label="Name"></td>
    <td><input class="f-room" value="${esc(d.room)}" placeholder="e.g. Lab 304" aria-label="Room"></td>
    <td><span class="badge"><span class="dot" style="background:${d.online ? 'var(--good)' : 'var(--crit)'}"></span>${d.online ? t('online') : t('offline')}</span></td>
    <td>${d.last_seen_unix ? ago(now - d.last_seen_unix) : '—'}</td><td class="n">${d.last_rssi ?? '–'}</td><td>${esc(d.fw)}</td>
    <td><label><input type="checkbox" class="f-en" ${d.enabled ? 'checked' : ''}> on</label></td>
    <td><button class="btn ghost f-save">Save</button><span class="ok"></span></td></tr>`).join('');
  $$('.f-save').forEach(b => b.onclick = async () => {
    const tr = b.closest('tr');
    await call('PATCH', 'devices/' + encodeURIComponent(tr.dataset.id), {name: tr.querySelector('.f-name').value, room: tr.querySelector('.f-room').value, enabled: tr.querySelector('.f-en').checked});
    tr.querySelector('.ok').textContent = 'Saved'; refresh();
  });
  $('#counts').textContent = `${s.counts.readings.toLocaleString()} readings · ${s.counts.wifi_scans.toLocaleString()} WiFi scans · ${s.counts.annotations} notes`;
}

async function refresh() {
  const editing = document.activeElement?.closest('#devices');
  const [summary, all] = await Promise.all([get('summary'), get('insights')]);
  S.summary = summary; S.rooms = all.rooms || []; S.updatedAt = Date.now();
  syncDeviceSelect();
  const on = summary.devices.filter(d => d.online).length;
  $('#sub').textContent = t('sub', {n: summary.devices.length, on, ago: ago(0)}).replace(/&amp;/g, '&');
  renderOverview();
  if (!editing) renderDevices();
  if (S.view === 'insights') loadInsight();
  if (S.view === 'signals') { loadSeries(); loadLogs(); }
}

$('#device').onchange = e => { S.device = e.target.value; log('select_room', S.device); syncDeviceSelect(); if (S.view === 'insights') loadInsight(); if (S.view === 'signals') loadSeries(); };
$('#refreshBtn').onclick = () => { log('refresh'); refresh(); };
$('#langBtn').onclick = () => {
  lang = lang === 'en' ? 'bn' : 'en'; localStorage.setItem('rp.lang', lang); log('language', lang);
  applyI18n(); renderOverview(); renderInsight(); if (S.summary) renderDevices(); if (S.study) renderStudy(); updateBanner();
};
$('#note').onsubmit = async e => {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(e.target));
  if (body.people === '') delete body.people;
  await call('POST', 'annotations', body);
  e.target.note.value = ''; $('#saved').textContent = 'Saved ' + new Date().toLocaleTimeString();
  log('annotation', body.activity || null);
};

// ======================================================================= study
async function loadStudy() { S.study = await get('study'); renderStudy(); }

function renderStudy() {
  const s = S.study; if (!s) return;
  const fmt = m => m ? `${num(m.mean)} <span class="muted">(${num(m.sd)})</span>` : '—';
  $('#resultsTable tbody').innerHTML = s.by_tier.map(r => `<tr><td>${r.tier} · ${t('tier.' + r.tier)}</td><td>${num(r.n)}</td><td>${fmt(r.sus)}</td><td>${fmt(r.trust)}</td><td>${fmt(r.understanding)}</td><td>${fmt(r.seconds)}</td>
    <td>${num(r.feedback.correct)}/${num(r.feedback.wrong)}/${num(r.feedback.normal)}</td><td>${num(r.explain_opens)}</td></tr>`).join('');
  $('#participants tbody').innerHTML = s.participants.map(p => `<tr><td><b>${esc(p.code)}</b></td><td>${esc(p.group || '—')}</td>
    <td>${p.tier_order.map(x => num(x)).join(' → ')}</td><td>${p.completed_at ? t('study.done') : `${num(p.current_step)}/${num(p.tier_order.length)}`}</td><td>${p.language}</td>
    <td>${p.completed_at ? '' : `<button class="btn ghost" data-run="${esc(p.code)}">${t('study.run')}</button>`}</td></tr>`).join('')
    || '<tr><td colspan="6" class="muted">—</td></tr>';
  $$('[data-run]').forEach(b => b.onclick = () => startSession(s.participants.find(p => p.code === b.dataset.run)));
}

$('#newParticipant').onsubmit = async e => {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(e.target));
  if (!body.code) delete body.code;
  body.consent = !!body.consent;
  try { await call('POST', 'study/participants', body); e.target.reset(); loadStudy(); }
  catch (err) { alert(err.data?.message || err.message); }
};

function startSession(p) {
  S.participant = p; S.tierStartedAt = Date.now(); S.feedbackGiven = {};
  if (p.language && p.language !== lang) { lang = p.language; applyI18n(); }
  document.body.classList.add('participant');
  log('tier_start', String(currentTier()), {step: p.current_step});
  updateBanner(); setView('insights');
}
function endSession() {
  log('session_exit'); flush();
  S.participant = null; document.body.classList.remove('participant'); $('#studyBanner').hidden = true; setView('study');
}
function updateBanner() {
  const p = S.participant; if (!p) return;
  $('#studyBanner').hidden = false;
  $('#sbTitle').textContent = t('study.banner', {code: p.code, step: p.current_step + 1, total: p.tier_order.length}).replace(/&amp;/g, '&');
  $('#sbSub').textContent = t('study.bannerSub', {done: t('study.next')});
  $('#sbDone').textContent = t('study.next');
}
$('#sbExit').onclick = endSession;
$('#sbDone').onclick = () => { log('tier_done', String(currentTier())); runQuestionnaires(); };

// ---- questionnaire modal: SUS -> trust -> understanding for the tier just used
async function runQuestionnaires() {
  const p = S.participant, tier = currentTier(), seconds = Math.round((Date.now() - S.tierStartedAt) / 1000);
  for (const [inst, title] of [['sus', 'q.sus'], ['trust', 'q.trust'], ['understanding', 'q.under']]) {
    const answers = await ask(inst, title, inst === 'understanding');
    await call('POST', 'study/questionnaire', {participant_code: p.code, tier, instrument: inst, answers, seconds_on_tier: seconds});
  }
  const next = await call('POST', `study/participants/${encodeURIComponent(p.code)}/advance`);
  if (next.completed_at) {
    flush(); S.participant = null; document.body.classList.remove('participant'); $('#studyBanner').hidden = true;
    alert(t('study.finished')); setView('study'); return;
  }
  S.participant = next; S.tierStartedAt = Date.now(); S.feedbackGiven = {};
  log('tier_start', String(currentTier()), {step: next.current_step});
  updateBanner(); loadInsight(); scrollTo(0, 0);
}

function ask(inst, titleKey, last) {
  const q = QUESTIONS[inst], items = q[lang] || q.en, n = q.scale;
  $('#qTitle').textContent = t(titleKey);
  $('#qIntro').textContent = t('q.intro');
  $('#qErr').textContent = '';
  $('#qSubmit').textContent = last ? t('q.finish') : t('q.next');
  $('#qItems').innerHTML = items.map((txt, i) => `<fieldset class="q" style="border:0;margin:0"><legend><p>${num(i + 1)}. ${esc(txt)}</p></legend>
    <div class="scale"><span>${t('scale.disagree')}</span>${Array.from({length: n}, (_, k) => `<label><input type="radio" name="q${i}" value="${k + 1}" required><span>${num(k + 1)}</span></label>`).join('')}<span>${t('scale.agree')}</span></div></fieldset>`).join('');
  $('#qModal').classList.add('open');
  $('#qItems input')?.focus();
  return new Promise(resolve => {
    $('#qForm').onsubmit = e => {
      e.preventDefault();
      const answers = items.map((_, i) => +(new FormData(e.target).get('q' + i) || 0));
      if (answers.some(a => !a)) { $('#qErr').textContent = t('q.missing'); return; }
      $('#qModal').classList.remove('open');
      resolve(answers);
    };
  });
}

// ======================================================================= boot
applyI18n();
refresh().catch(err => { $('#sub').textContent = 'Error: ' + err.message; });
setInterval(() => { if (!S.participant || S.view !== 'insights') refresh().catch(() => {}); }, 60000);
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => S.view === 'signals' && loadSeries(), 200); });
log('session_open');
})();
