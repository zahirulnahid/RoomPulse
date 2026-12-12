(() => {
  const { base, csrf } = window.RP || { base: '', csrf: '' };
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmtT = (t, long) => new Date(t * 1000).toLocaleString([], long
    ? { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' } : { hour: '2-digit', minute: '2-digit' });
  const fmtFull = t => new Date(t * 1000).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const ago = s => s < 60 ? s + 's ago' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : Math.floor(s / 86400) + ' d ago';

  const VIEWS = ['overview', 'insights', 'signals', 'study', 'data'];
  const HIDDEN_KEY = 'rp_hidden_devices';
  const loadHidden = () => { try { return new Set(JSON.parse(localStorage.getItem(HIDDEN_KEY) || '[]')); } catch { return new Set(); } };
  const saveHidden = set => { try { localStorage.setItem(HIDDEN_KEY, JSON.stringify([...set])); } catch {} };

  const I18N = {
    en: {
      loading: 'Loading…', refresh: 'Refresh', logout: 'Log out',
      'nav.overview': 'Overview', 'nav.insights': 'Insights', 'nav.signals': 'Signals & Logs',
      'nav.study': 'HCI Study', 'nav.data': 'Data & Devices',
      'nav.back': '← Back',
      'src.live': 'Live Room', 'src.scenarios': 'Study Scenarios',
      'mode.expert': 'Mode: Expert', 'mode.simple': 'Mode: Simple',
      'help.btn': '? Guide', 'help.banner_title': 'New to RoomPulse?',
      'help.banner_sub': 'Take a 1-minute tour to understand privacy, readiness badges, and false-alarm controls.',
      'help.open': 'Open 1-min Guide',
      'privacy.detailed': 'Privacy: Detailed', 'privacy.summary': 'Privacy: Summary Only',
      'tier.1': 'Raw Data', 'tier.2': 'Summary', 'tier.3': 'Advice', 'tier.4': 'Explainable',
      'signals.title': 'Signals', 'chart.gas': 'Gas & air quality',
      'chart.gas.d': 'Average raw value per minute (0–1023), higher = more gas/pollution',
      'chart.sound': 'Sound level', 'chart.sound.d': 'Loudest moment in each minute',
      'chart.motion': 'Motion', 'chart.motion.d': 'Seconds of PIR motion per minute',
      'chart.wifi': 'WiFi devices', 'chart.wifi.d': 'Phones/laptops on the room\'s WiFi (occupancy proxy)',
      'chart.vib': 'Vibration', 'chart.vib.d': 'SW-420 events per minute',
      'logs.title': 'Live Logs', 'logs.ingest': 'Server Ingest & Config Logs', 'logs.readings': 'Readings Log',
      'study.new': 'New Participant', 'study.code': 'Code', 'study.group': 'Group', 'study.lang': 'Language',
      'study.consent': 'Participant gave informed consent', 'study.create': 'Start Session',
      'study.how': 'Participants evaluate 6 reproducible vignettes across the 4 interface tiers in counterbalanced order.',
      'study.results': 'Study Results', 'study.tier': 'Tier', 'study.acc': 'Accuracy', 'study.lat': 'Latency',
      'study.trust': 'Trust', 'study.under': 'Clarity', 'study.load': 'Workload', 'study.priv': 'Privacy',
      'study.time': 'Time', 'study.fb': 'Feedback', 'study.why': 'Why?', 'study.participants': 'Participants',
      'study.order': 'Order', 'study.progress': 'Progress', 'study.exit': 'Exit Study Mode',
      'note.title': 'Ground-truth note', 'note.room': 'Room', 'note.people': 'People in room',
      'note.activity': 'Activity', 'note.note': 'Note', 'note.save': 'Save note',
      'note.help': 'Notes are timestamped now and appear as dashed markers on the charts.',
      'devices.title': 'Devices', 'devices.help': 'New boards appear automatically after their first push. You can hide test/unused boards from Overview.',
      'export.title': 'Export & API',
      'ins.quality': 'Data quality', 'ins.occupancy': 'Occupancy', 'ins.air': 'Air Quality',
      'ins.noise': 'Noise', 'ins.comfort': 'Comfort Index', 'ins.readiness': 'Room Readiness',
      'ins.why': 'Why? (Evidence & Baseline)', 'ins.helpful': 'Was this helpful?',
      'ins.accurate': 'Accurate', 'ins.wrong': 'Wrong', 'ins.normal': 'Normal here',
      'ins.undo': '↺ Undo',
      'ins.adapted': 'Adapted from your "Normal here" feedback',
      'ins.privacy_hidden': 'Exact device/headcount hidden (Privacy Mode)',
      'guide.happening': 'What is happening', 'guide.action': 'What to do', 'guide.precaution': 'Precaution',
      'guide.sensor_help': 'What these sensor numbers mean & precautions',
      'dec.title': 'Your Decision for This Room',
      'dec.conf': 'How confident are you in this decision?',
      'dec.submit': 'Submit Decision & Next',
      'dec.finish': 'Submit Decision & Open Questionnaire',
      'dec.choose': 'Please select one action above before continuing.',
    },
    bn: {
      loading: 'লোড হচ্ছে…', refresh: 'রিফ্রেশ', logout: 'লগ আউট',
      'nav.overview': 'সারসংক্ষেপ', 'nav.insights': 'ইনসাইটস', 'nav.signals': 'সিগন্যাল ও লগ',
      'nav.study': 'গবেষণা', 'nav.data': 'ডাটা ও ডিভাইস',
      'nav.back': '← পেছনে যান',
      'src.live': 'লাইভ রুম', 'src.scenarios': 'স্টাডি সিনারিও',
      'mode.expert': 'মোড: এক্সপার্ট', 'mode.simple': 'মোড: সহজ (Simple)',
      'help.btn': '? গাইড', 'help.banner_title': 'RoomPulse-এ নতুন?',
      'help.banner_sub': 'প্রাইভেসি, রুমের উপযোগিতা ও ভুল অ্যালার্ট নিয়ন্ত্রণ বুঝতে ১ মিনিটের গাইড দেখুন।',
      'help.open': '১ মিনিটের গাইড দেখুন',
      'privacy.detailed': 'প্রাইভেসি: বিস্তারিত', 'privacy.summary': 'প্রাইভেসি: শুধু সারসংক্ষেপ',
      'tier.1': 'র ডাটা', 'tier.2': 'সারাংশ', 'tier.3': 'পরামর্শ', 'tier.4': 'ব্যাখ্যাসহ',
      'signals.title': 'সিগন্যাল', 'chart.gas': 'গ্যাস ও বায়ুর মান',
      'chart.gas.d': 'প্রতি মিনিটের গড় মান (০–১০২৩)',
      'chart.sound': 'শব্দের মাত্রা', 'chart.sound.d': 'প্রতি মিনিটের সর্বোচ্চ শব্দ',
      'chart.motion': 'নড়াচড়া (Motion)', 'chart.motion.d': 'প্রতি মিনিটে PIR মোশন (সেকেন্ড)',
      'chart.wifi': 'ওয়াইফাই ডিভাইস', 'chart.wifi.d': 'রুমে সংযুক্ত ফোন/ল্যাপটপের সংখ্যা',
      'chart.vib': 'কম্পন (Vibration)', 'chart.vib.d': 'প্রতি মিনিটে SW-420 ইভেন্ট',
      'logs.title': 'লাইভ লগ', 'logs.ingest': 'সার্ভার ইনজেস্ট লগ', 'logs.readings': 'রিডিংস লগ',
      'study.new': 'নতুন অংশগ্রহণকারী', 'study.code': 'কোড', 'study.group': 'গ্রুপ', 'study.lang': 'ভাষা',
      'study.consent': 'অংশগ্রহণকারী সম্মতি দিয়েছেন', 'study.create': 'শুরু করুন',
      'study.how': '৪টি ইন্টারফেস স্তর ক্রমানুসারে ৬টি দৃশ্যকল্পের মাধ্যমে মূল্যায়ন করা হবে।',
      'study.results': 'ফলাফল', 'study.tier': 'স্তর', 'study.acc': 'সঠিকতা', 'study.lat': 'সময় (ms)',
      'study.trust': 'আস্থা', 'study.under': 'বোধ্যতা', 'study.load': 'মানসিক চাপ', 'study.priv': 'প্রাইভেসি',
      'study.time': 'সময়', 'study.fb': 'মতামত', 'study.why': 'কেন?', 'study.participants': 'অংশগ্রহণকারী',
      'study.order': 'ক্রম', 'study.progress': 'অগ্রগতি', 'study.exit': 'স্টাডি মোড বন্ধ',
      'note.title': 'নোট যোগ করুন', 'note.room': 'রুম', 'note.people': 'মানুষের সংখ্যা',
      'note.activity': 'কার্যক্রম', 'note.note': 'নোট', 'note.save': 'সংরক্ষণ',
      'note.help': 'নোটগুলো চার্টে ড্যাশ চিহ্ন হিসেবে দেখা যাবে।',
      'devices.title': 'ডিভাইসসমূহ', 'devices.help': 'প্রথম পুশের পর নতুন বোর্ড স্বয়ংক্রিয়ভাবে এখানে যুক্ত হবে।',
      'export.title': 'এক্সপোর্ট ও এপিআই',
      'ins.quality': 'ডাটা গুণমান', 'ins.occupancy': 'উপস্থিতি', 'ins.air': 'বায়ুর মান',
      'ins.noise': 'শব্দ', 'ins.comfort': 'স্বস্তি সূচক', 'ins.readiness': 'প্রবেশের উপযোগিতা',
      'ins.why': 'কেন? (প্রমাণ ও বেসলাইন)', 'ins.helpful': 'এই পরামর্শ কি সহায়ক ছিল?',
      'ins.accurate': 'সঠিক', 'ins.wrong': 'ভুল', 'ins.normal': 'এখানে স্বাভাবিক',
      'ins.undo': '↺ পূর্বাবস্থায় ফিরুন',
      'ins.adapted': 'আপনার "স্বাভাবিক" মতামত অনুযায়ী সমন্বিত',
      'ins.privacy_hidden': 'সঠিক সংখ্যা গোপন রাখা হয়েছে (প্রাইভেসি মোড)',
      'guide.happening': 'এখন কী হচ্ছে', 'guide.action': 'কী করবেন', 'guide.precaution': 'সতর্কতা (Precaution)',
      'guide.sensor_help': 'কোন সেন্সরের মান কী বোঝায় ও সতর্কতা',
      'dec.title': 'এই রুমের জন্য আপনার সিদ্ধান্ত কী?',
      'dec.conf': 'এই সিদ্ধান্তে আপনি কতটা নিশ্চিত?',
      'dec.submit': 'সিদ্ধান্ত জমা দিন ও পরেরটি দেখুন',
      'dec.finish': 'সিদ্ধান্ত জমা দিন ও প্রশ্নমালা খুলুন',
      'dec.choose': 'এগিয়ে যাওয়ার আগে উপরের একটি সিদ্ধান্ত বেছে নিন।',
    }
  };

  const STATE_COPY = {
    en: {
      empty: 'empty', occupied: 'occupied', busy: 'busy',
      good: 'good', moderate: 'moderate', poor: 'poor', danger: 'danger', unknown: 'unknown',
      quiet: 'quiet', loud: 'loud', fair: 'fair',
      ready: 'Ready to enter', caution: 'Check attention', action: 'Needs adjustment', critical: 'Safety alert', offline: 'Offline',
    },
    bn: {
      empty: 'খালি', occupied: 'ব্যবহৃত', busy: 'ব্যস্ত',
      good: 'ভালো', moderate: 'মাঝারি', poor: 'খারাপ', danger: 'বিপজ্জনক', unknown: 'অজানা',
      quiet: 'শান্ত', loud: 'কোলাহল', fair: 'মোটামুটি',
      ready: 'থাকার উপযোগী', caution: 'সতর্কতা', action: 'সমন্বয় প্রয়োজন', critical: 'জরুরি সতর্কতা', offline: 'অফলাইন',
    }
  };

  const REC_COPY = {
    en: {
      check_sensor: ['Verify sensor connection or placement', 'Recent readings show an offline gap, missing minutes, or a stuck sensor reading.'],
      gas_check: ['High gas or smoke level detected', 'Consider checking the room promptly and opening windows or doors for safety.'],
      aerosol_spike: ['Brief air spike likely from spray or aerosol', 'Levels peaked briefly after movement and are already dropping — consider airing briefly or mark normal if air freshener was used.'],
      ventilate: ['Consider opening a window or increasing ventilation', 'Air quality (MQ-135) is elevated or rising compared to this room\'s clean-air baseline.'],
      reduce_noise: ['Elevated sound level noticed', 'Sound peaks are noticeably above this room\'s quiet baseline.'],
      energy_save: ['Room recently became empty — save energy', 'No movement or extra Wi-Fi activity now after earlier occupancy; AC, fan, or lights could be switched off.'],
      crowded: ['Busy space with rising air load', 'Multiple devices/occupants and warm air signals suggest refreshing ventilation.'],
      focus_mode: ['Quiet focus environment active', 'Steady low-noise solo presence detected; non-urgent alerts can stay muted.'],
      unexpected_activity: ['Unexpected activity while room seems empty', 'Movement or sound exceeded this hour\'s usual quiet routine.'],
      routine_change: ['Routine differs from this hour\'s typical pattern', 'Activity, noise, or air differs noticeably from the past 7-day baseline.'],
      all_good: ['Room is comfortable and ready', 'Air quality, noise, and safety signals are all within healthy baseline range.'],
    },
    bn: {
      check_sensor: ['সেন্সর সংযোগ বা অবস্থা যাচাই করুন', 'সাম্প্রতিক ডাটায় অফলাইন গ্যাপ অথবা আটকে থাকা সেন্সর রিডিং পাওয়া গেছে।'],
      gas_check: ['গ্যাস বা ধোঁয়ার মাত্রা বেশি রয়েছে', 'নিরাপত্তার জন্য দ্রুত রুমটি পরীক্ষা করুন এবং জানালা-দরজা খুলে দিন।'],
      aerosol_spike: ['সম্ভবত স্প্রে বা এয়ার ফ্রেশনারের সাময়িক স্পাইক', 'নড়াচড়ার পর বায়ুতে হঠাৎ মান বেড়ে আবার কমছে; গ্যাস লিক মনে হচ্ছে না।'],
      ventilate: ['জানালা খোলা বা ভেন্টিলেশন বাড়ানোর পরামর্শ', 'রুমের স্বাভাবিক পরিষ্কার বাতাসের বেসলাইনের তুলনায় দূষণ বাড়ছে।'],
      reduce_noise: ['রুমের শব্দের মাত্রা স্বাভাবিকের চেয়ে বেশি', 'শান্ত অবস্থার বেসলাইনের তুলনায় শব্দের পিক বেশি পাওয়া গেছে।'],
      energy_save: ['রুমটি সম্প্রতি খালি হয়েছে — বিদ্যুৎ সাশ্রয় করুন', 'আগে উপস্থিতি থাকলেও এখন নড়াচড়া ও ওয়াইফাই বন্ধ; এসি, ফ্যান বা লাইট বন্ধ করা যেতে পারে।'],
      crowded: ['রুমে ভিড় ও বাতাসে চাপ বেড়েছে', 'বেশি মানুষ ও বায়ুর মান কমার কারণে ভেন্টিলেশন চালু করা ভালো।'],
      focus_mode: ['শান্ত ও মনোযোগী কাজের পরিবেশ', 'একক উপস্থিতি ও শান্ত পরিবেশ রয়েছে; অপ্রয়োজনীয় নোটিফিকেশন বন্ধ রাখতে পারেন।'],
      unexpected_activity: ['খালি সময়ে অস্বাভাবিক নড়াচড়া শনাক্ত হয়েছে', 'এই সময়ের স্বাভাবিক রুটিনের বাইরে নড়াচড়া বা শব্দ পাওয়া গেছে।'],
      routine_change: ['স্বাভাবিক রুটিনের চেয়ে ভিন্ন প্যাটার্ন', 'গত ৭ দিনের এই সময়ের তুলনায় কাজ বা পরিবেশের ধরন কিছুটা আলাদা।'],
      all_good: ['রুমের পরিবেশ আরামদায়ক ও উপযোগী', 'বায়ুর মান, শব্দ ও নিরাপত্তা সিগন্যাল স্বাভাবিক সীমার মধ্যে আছে।'],
    }
  };

  const REC_PRECAUTION = {
    en: {
      check_sensor: ['Check power/Wi-Fi cable, loose jumper pins, or PIR delay pot.', 'Do NOT assume the room is safe or empty while the sensor is offline or latched.'],
      gas_check: ['Inspect stove, gas line, or smoke source and open windows/doors.', 'Do NOT toggle electric switches or light flames if gas smell is present; evacuate if levels stay high.'],
      aerosol_spike: ['Wait 5–10 minutes or open a window briefly; click "Normal here" if you sprayed air freshener/coil.', 'Usually non-hazardous, but verify visually if smoke or burning smell persists.'],
      ventilate: ['Open a window/door or turn on exhaust/ventilation for 10–15 minutes.', 'Closed rooms with rising VOC/CO₂ cause fatigue, drowsiness, and discomfort over time.'],
      reduce_noise: ['Lower speaker volume or move calls/meetings to avoid disturbance.', 'Sustained loud noise reduces concentration and comfort for nearby occupants.'],
      energy_save: ['Turn off AC, fans, or lights that may still be running in the empty room.', 'Confirm nobody is resting quietly with phone Wi-Fi off before cutting power remotely.'],
      crowded: ['Increase airflow or split into a larger space if occupancy stays high.', 'Crowded spaces trap heat and stale air quickly, lowering air quality.'],
      focus_mode: ['Keep non-urgent alerts muted during focused work/study.', 'Crack a window or take a short air break every 1–2 hours in closed rooms.'],
      unexpected_activity: ['Check whether someone entered unexpectedly or if a pet/door triggered movement.', 'Verify locks/access if the space should be empty at this hour.'],
      routine_change: ['Check room status or click "Normal here" if this change is planned (e.g., holiday or guest).', 'Helps separate intentional schedule shifts from genuine issues.'],
      all_good: ['No urgent action needed — safe and ready to enter or stay.', 'Keep normal ventilation habits; the system continues monitoring silently without cameras/audio.'],
    },
    bn: {
      check_sensor: ['পাওয়ার/Wi-Fi কেবল, লুজ তার বা PIR পট চেক করুন।', 'সেন্সর অফলাইন বা আটকে থাকা অবস্থায় রুমকে খালি বা নিরাপদ ধরে নেবেন না।'],
      gas_check: ['চুলা, গ্যাস লাইন বা ধোঁয়ার উৎস দেখুন এবং জানালা-দরজা খুলুন।', 'গ্যাসের গন্ধ পেলে সুইচ অন/অফ বা আগুন জ্বালাবেন না; মাত্রা না কমলে বাইরে চলে যান।'],
      aerosol_spike: ['৫–১০ মিনিট অপেক্ষা করুন বা হালকা বাতাস চলাচল দিন; স্প্রে/কয়েল হলে "এখানে স্বাভাবিক" চাপুন।', 'গন্ধ বা ধোঁয়া দীর্ঘস্থায়ী হলে তবেই সরাসরি পরীক্ষা করুন।'],
      ventilate: ['১০–১৫ মিনিটের জন্য জানালা খুলুন বা এক্সহস্ট/ভেন্টিলেশন চালান।', 'বদ্ধ ঘরে দূষণ জমলে মাথাব্যথা, ঝিমুনি ও মনোযোগ কমে যেতে পারে।'],
      reduce_noise: ['স্পিকার/কথার শব্দ কমান বা মিটিং আলাদা স্থানে নিন।', 'দীর্ঘক্ষণ অতিরিক্ত শব্দ আশপাশের মানুষের মনোযোগ নষ্ট করে।'],
      energy_save: ['রুম খালি থাকায় অপ্রয়োজনীয় এসি, ফ্যান বা লাইট বন্ধ করুন।', 'দূর থেকে বিদ্যুৎ বন্ধ করার আগে নিশ্চিত হোন কেউ নীরবে বিশ্রাম নিচ্ছেন কি না।'],
      crowded: ['জানালা খুলে বা এসি ফ্রেশ-এয়ার মোডে দিয়ে বাতাস চলাচল বাড়ান।', 'বেশি মানুষ থাকলে বদ্ধ ঘরে দ্রুত অক্সিজেন কমে বাতাস ভারী হয়ে যায়।'],
      focus_mode: ['মনোযোগী কাজের জন্য অপ্রয়োজনীয় অ্যালার্ট নীরব রাখুন।', 'দীর্ঘক্ষণ দরজা বন্ধ থাকলে ১–২ ঘণ্টা পরপর সামান্য বাতাস চলাচল রাখুন।'],
      unexpected_activity: ['কেউ রুমে ঢুকেছে নাকি দরজা/বাতাসে নড়াচড়া হয়েছে তা যাচাই করুন।', 'অফ-আওয়ারে রুম খালি থাকার কথা থাকলে নিরাপত্তা নিশ্চিত করুন।'],
      routine_change: ['পরিকল্পিত পরিবর্তন (যেমন মেহমান/ছুটি) হলে "এখানে স্বাভাবিক" চাপুন।', 'এতে সিস্টেম আপনার নতুন রুটিন শিখে মিথ্যা সতর্কতা কমাবে।'],
      all_good: ['কোনো জরুরি পদক্ষেপ লাগবে না — রুম প্রবেশ ও থাকার জন্য উপযোগী।', 'স্বাভাবিক ভেন্টিলেশন বজায় রাখুন; ক্যামেরা/অডিও ছাড়াই মনিটরিং চলছে।'],
    }
  };

  const ISSUE_COPY = {
    en: {
      offline: p => `Device offline (${p.minutes ?? '?'} min since last push)`,
      no_recent_data: () => 'No readings in the last 15 minutes',
      gaps: p => `${p.percent}% missing minutes in the last 15m window`,
      clock_estimated: () => 'Timestamps estimated from uptime (NTP not synced)',
      sensor_fault: p => `${p.sensor} signal pinned/stuck — excluded from voting; check wiring`,
      no_wifi_scan: () => 'No Wi-Fi occupancy scan available yet',
      sensor_warmup: () => 'MQ sensors appear to be warming up after reboot/outage',
    },
    bn: {
      offline: p => `ডিভাইস অফলাইন (${p.minutes ?? '?'} মিনিট আগে শেষ ডাটা)`,
      no_recent_data: () => 'গত ১৫ মিনিটে কোনো ডাটা নেই',
      gaps: p => `গত ১৫ মিনিটে ${p.percent}% ডাটা অনুপস্থিত`,
      clock_estimated: () => 'সময় আপটাইম থেকে অনুমান করা হয়েছে',
      sensor_fault: p => `${p.sensor} সিগন্যাল একটানা আটকে আছে — সংযোগ পরীক্ষা করুন`,
      no_wifi_scan: () => 'ওয়াইফাই স্ক্যান ডাটা এখনো আসেনি',
      sensor_warmup: () => 'পাওয়ার অন বা বিভ্রাটের পর সেন্সর ওয়ার্ম-আপ হচ্ছে',
    }
  };

  const DECISION_OPTIONS = [
    { id: 'normal_ready', en: 'Normal / Safe & ready to use', bn: 'স্বাভাবিক / থাকার ও ব্যবহারের উপযোগী' },
    { id: 'ventilate', en: 'Open window / Increase ventilation', bn: 'জানালা খুলুন / বাতাস চলাচল বাড়ান' },
    { id: 'focus_quiet', en: 'Quiet focus session — do not disturb', bn: 'শান্ত কাজের সময় — বিরক্ত করবেন না' },
    { id: 'energy_save', en: 'Room vacated — turn off AC / lights', bn: 'রুম খালি — এসি/ফ্যান/লাইট বন্ধ করুন' },
    { id: 'hazard_check', en: 'Gas, smoke, or urgent hazard — inspect now', bn: 'গ্যাস/ধোঁয়া বা জরুরি বিপদ — দ্রুত পরীক্ষা করুন' },
    { id: 'sensor_fault', en: 'Sensor fault / offline — verify hardware', bn: 'সেন্সর ত্রুটি বা অফলাইন — হার্ডওয়্যার যাচাই করুন' },
  ];

  const QUESTIONNAIRE_SCHEMA = [
    {
      instrument: 'seq',
      title: { en: '1 · Task Ease (SEQ)', bn: '১ · কাজের সহজলভ্যতা (SEQ)' },
      max: 7,
      lo: { en: 'Very difficult', bn: 'খুব কঠিন' }, hi: { en: 'Very easy', bn: 'খুব সহজ' },
      items: [{ en: 'Overall, how easy or difficult was it to make decisions using this interface tier?', bn: 'এই ইন্টারফেস স্তর ব্যবহার করে সিদ্ধান্ত নেওয়া কতটা সহজ বা কঠিন ছিল?' }],
    },
    {
      instrument: 'sus',
      title: { en: '2 · System Usability Scale (SUS)', bn: '২ · সিস্টেম ইউজেবিলিটি স্কেল (SUS)' },
      max: 5,
      lo: { en: 'Strongly disagree', bn: 'সম্পূর্ণ দ্বিমত' }, hi: { en: 'Strongly agree', bn: 'সম্পূর্ণ একমত' },
      items: [
        { en: 'I think that I would like to use this interface frequently.', bn: 'আমি এই ইন্টারফেসটি নিয়মিত ব্যবহার করতে চাইব।' },
        { en: 'I found the interface unnecessarily complex.', bn: 'ইন্টারফেসটি অপ্রয়োজনীয়ভাবে জটিল মনে হয়েছে।' },
        { en: 'I thought the interface was easy to use.', bn: 'ইন্টারফেসটি ব্যবহার করা সহজ মনে হয়েছে।' },
        { en: 'I think that I would need the support of a technical person to use this interface.', bn: 'এটি ব্যবহার করতে আমার টেকনিক্যাল কারও সাহায্যের প্রয়োজন হবে।' },
        { en: 'I found the various functions in this interface were well integrated.', bn: 'ইন্টারফেসের বিভিন্ন অংশগুলো সুসংগঠিত ছিল।' },
        { en: 'I thought there was too much inconsistency in this interface.', bn: 'ইন্টারফেসটিতে অসঙ্গতি বেশি মনে হয়েছে।' },
        { en: 'I would imagine that most people would learn to use this interface very quickly.', bn: 'বেশিরভাগ মানুষ খুব দ্রুত এটি ব্যবহার করতে শিখে যাবে।' },
        { en: 'I found the interface very cumbersome to use.', bn: 'ইন্টারফেসটি ব্যবহার করা বেশ ঝামেলার মনে হয়েছে।' },
        { en: 'I felt very confident using the interface.', bn: 'ইন্টারফেসটি ব্যবহার করতে গিয়ে আমি আত্মবিশ্বাসী ছিলাম।' },
        { en: 'I needed to learn a lot of things before I could get going with this interface.', bn: 'এটি ব্যবহার শুরু করার আগে আমাকে অনেক কিছু শিখতে হয়েছে।' },
      ],
    },
    {
      instrument: 'trust',
      title: { en: '3 · Trust in Automated Insights (Jian et al.)', bn: '৩ · সিস্টেমের ওপর আস্থা (Trust)' },
      max: 7,
      lo: { en: 'Not at all', bn: 'একদমই না' }, hi: { en: 'Extremely', bn: 'সম্পূর্ণরূপে' },
      items: [
        { en: 'The system provides reliable room assessments.', bn: 'সিস্টেমটি নির্ভরযোগ্য রুম তথ্য দেয়।' },
        { en: 'I can trust this interface when making decisions remotely.', bn: 'দূর থেকে সিদ্ধান্ত নেওয়ার সময় আমি এই ইন্টারফেসে আস্থা রাখতে পারি।' },
        { en: 'The interface is helpful and dependable.', bn: 'ইন্টারফেসটি সহায়ক ও ভরসাযোগ্য।' },
        { en: 'I understand why the system showed these alerts or states.', bn: 'সিস্টেম কেন এই অবস্থা বা সতর্কতা দেখাল তা আমি বুঝতে পেরেছি।' },
        { en: 'I am suspicious of the interface\'s outputs.', bn: 'ইন্টারফেসের ফলাফল নিয়ে আমার সন্দেহ রয়েছে।' },
        { en: 'The interface could lead me to make a wrong action.', bn: 'ইন্টারফেসটি আমাকে ভুল সিদ্ধান্তের দিকে নিয়ে যেতে পারে।' },
      ],
    },
    {
      instrument: 'understanding',
      title: { en: '4 · Interpretability & Clarity', bn: '৪ · স্বচ্ছতা ও বোধগম্যতা' },
      max: 7,
      lo: { en: 'Strongly disagree', bn: 'একমত নই' }, hi: { en: 'Strongly agree', bn: 'সম্পূর্ণ একমত' },
      items: [
        { en: 'It was clear what was happening inside the room.', bn: 'রুমের ভেতরে কী ঘটছে তা স্পষ্টভাবে বোঝা গেছে।' },
        { en: 'It was clear whether the system was uncertain or a sensor had a fault.', bn: 'সিস্টেম কখন অনিশ্চিত বা সেন্সরে ত্রুটি আছে তা বোঝা গেছে।' },
      ],
    },
    {
      instrument: 'workload',
      title: { en: '5 · Cognitive Workload (NASA-TLX Short)', bn: '৫ · মানসিক চাপ (Cognitive Workload)' },
      max: 7,
      lo: { en: 'Very low', bn: 'খুব কম' }, hi: { en: 'Very high', bn: 'খুব বেশি' },
      items: [
        { en: 'Mental Demand: How mentally demanding was interpreting this interface?', bn: 'মানসিক চাহিদা: এই ইন্টারফেস বুঝতে কতটা মানসিক পরিশ্রম হয়েছে?' },
        { en: 'Temporal Demand: How hurried or rushed did you feel?', bn: 'সময়ের চাপ: সিদ্ধান্ত নিতে কতটা তাড়াহুড়ো মনে হয়েছে?' },
        { en: 'Effort: How hard did you have to work to reach the right decision?', bn: 'প্রচেষ্টা: সঠিক সিদ্ধান্তে পৌঁছাতে কতটা কষ্ট করতে হয়েছে?' },
        { en: 'Frustration: How insecure, discouraged, or annoyed did you feel?', bn: 'বিরক্তি/হতাশা: ব্যবহার করার সময় কতটা বিরক্ত বা অনিশ্চিত লেগেছে?' },
      ],
    },
    {
      instrument: 'privacy',
      title: { en: '6 · Perceived Privacy & Autonomy', bn: '৬ · প্রাইভেসি ও স্বাধীনতা' },
      max: 7,
      lo: { en: 'Strongly disagree', bn: 'একমত নই' }, hi: { en: 'Strongly agree', bn: 'সম্পূর্ণ একমত' },
      items: [
        { en: 'This monitoring approach respects the privacy of people inside the room.', bn: 'এই পদ্ধতি রুমের মানুষের প্রাইভেসি রক্ষা করে।' },
        { en: 'I would feel comfortable having this system in my own shared home or office.', bn: 'আমার নিজের বাসা বা অফিসে এই সিস্টেম থাকলে আমি স্বস্তিবোধ করব।' },
        { en: 'The interface wording feels respectful and non-controlling (supports autonomy).', bn: 'ইন্টারফেসের ভাষা সম্মানজনক ও সহায়ক—আদেশমূলক নয়।' },
      ],
    },
  ];

  let lang = 'en', minutes = 360, device = '', summary = null, insightsById = {}, lastReadings = [], ingestRows = [],
    logTab = 'ingest', tier = 4, chartSeq = 0, hidden = loadHidden(), showHidden = false,
    activeView = 'overview', viewHistory = [], studySession = null, tierOpenedAt = Date.now(),
    insightSource = 'live', privacyMode = false, uiMode = localStorage.getItem('rp_ui_mode') || 'expert',
    studyScenarios = [], activeStudyScenarios = [], scenarioIdx = 0, consentedParticipants = new Set(),
    scenarioOpenedAt = Date.now(), completedScenarios = new Set(), selectedDecision = null;

  const tWord = w => STATE_COPY[lang]?.[w] || w;
  const tUi = k => I18N[lang]?.[k] || I18N.en[k] || k;

  function applyI18n() {
    const dict = I18N[lang] || I18N.en;
    document.body.classList.toggle('bn', lang === 'bn');
    $$('[data-i18n]').forEach(el => {
      const k = el.getAttribute('data-i18n');
      if (dict[k]) el.textContent = dict[k];
    });
    $('#langBtn').textContent = lang === 'en' ? 'বাংলা' : 'English';
    $('#privacyBtn').textContent = tUi(privacyMode ? 'privacy.summary' : 'privacy.detailed');
    $('#privacyBtn').setAttribute('aria-pressed', privacyMode ? 'true' : 'false');
    if ($('#modeBtn')) {
      $('#modeBtn').textContent = tUi(uiMode === 'simple' ? 'mode.simple' : 'mode.expert');
      $('#modeBtn').setAttribute('aria-pressed', uiMode === 'simple' ? 'true' : 'false');
    }
  }

  function applyUiMode() {
    const isSimple = uiMode === 'simple' && !studySession;
    document.body.classList.toggle('simple-mode', isSimple);
    if (isSimple) {
      tier = 4;
      insightSource = 'live';
      syncSourceButtons();
      if (!['overview', 'insights'].includes(activeView)) {
        setView('overview', true, false);
      }
    }
    applyI18n();
  }

  /** Deterministic Fisher-Yates shuffle seeded per participant+tier to prevent order/practice memory bias. */
  function seededShuffle(items, seedStr) {
    let h = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const rand = () => {
      h += 0x6D2B79F5;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  async function call(method, path, body) {
    const res = await fetch(base + '/' + path, {
      method, credentials: 'same-origin',
      headers: { 'Accept': 'application/json', 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401 || res.status === 419) { location.reload(); throw new Error('auth'); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.message || data.error || ('HTTP ' + res.status));
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }
  const get = path => call('GET', 'data/' + path);
  const logEvent = (event, extra = {}) => {
    if (!studySession) return;
    call('POST', 'study/events', {
      events: [{
        participant_code: studySession.code,
        tier,
        scenario_id: insightSource === 'scenarios' ? (studyScenarios[scenarioIdx]?.id || null) : null,
        device_id: device || null,
        client_ms: Date.now(),
        event,
        ...extra,
      }],
    }).catch(() => {});
  };

  // ---------- Hash-linked tabs + Back navigation ----------
  function viewFromHash() {
    const h = location.hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
    return VIEWS.includes(h) ? h : 'overview';
  }

  function updateNavBar() {
    const prev = viewHistory.length ? viewHistory[viewHistory.length - 1] : null;
    const backBtn = $('#pageBackBtn');
    if (backBtn) {
      backBtn.textContent = prev ? `${tUi('nav.back')} (${tUi('nav.' + prev)})` : `${tUi('nav.back')} (${tUi('nav.overview')})`;
      backBtn.disabled = !prev && activeView === 'overview';
    }
    const pageBar = $('#pageBar');
    if (pageBar) pageBar.style.display = activeView === 'overview' ? 'none' : '';   // nothing to go back to
    const crumb = $('#pageCrumb');
    if (crumb) {
      crumb.textContent = activeView === 'overview'
        ? tUi('nav.overview')
        : `${tUi('nav.overview')} › ${tUi('nav.' + activeView)}`;
    }
    $$('.page-jumps button[data-jump]').forEach(b => {
      b.setAttribute('aria-current', b.dataset.jump === activeView ? 'page' : 'false');
    });
  }

  function setView(v, updateHash = true, pushStack = true) {
    if (!VIEWS.includes(v)) v = 'overview';
    if (pushStack && activeView && activeView !== v) {
      viewHistory.push(activeView);
      if (viewHistory.length > 30) viewHistory.shift();
    }
    activeView = v;
    $$('.app-nav [role=tab]').forEach(x => x.setAttribute('aria-selected', x.dataset.view === v));
    $$('.view').forEach(sec => sec.classList.toggle('active', sec.id === 'view-' + v));
    if (updateHash && location.hash !== '#' + v) history.pushState({ view: v }, '', '#' + v);
    updateNavBar();
    if (v === 'signals') loadSeries();
    if (v === 'insights') loadInsights();
    if (v === 'study') loadStudy();
  }

  // ---------- Charts ----------
  function niceMax(v, min) {
    v = Math.max(v, min);
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    return Math.ceil(v / p) * p;
  }

  function drawChart(el, opt) {
    if (!el) return;
    const W = el.clientWidth || 340, H = 185, L = 38, R = 14, T = 12, B = 24, long = opt.t1 - opt.t0 > 86400;
    const x = t => L + (t - opt.t0) / (opt.t1 - opt.t0) * (W - L - R);
    const y = v => H - B - v / opt.yMax * (H - T - B);
    if (!opt.series.some(s => s.pts.length)) { el.innerHTML = '<div class="empty">No data in this time range</div>'; return; }

    const uid = ++chartSeq;
    let defs = '<defs>';
    opt.series.forEach((s, i) => {
      defs += `<linearGradient id="g${uid}_${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${s.color}" stop-opacity="0.24"/><stop offset="100%" stop-color="${s.color}" stop-opacity="0.01"/></linearGradient>`;
    });
    defs += '</defs>';

    let g = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(opt.label)}">${defs}`;
    for (let i = 0; i <= 3; i++) {
      const v = opt.yMax * i / 3, yy = y(v);
      g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="${css('--grid')}" stroke-dasharray="${i ? '3 3' : ''}"/><text x="${L - 6}" y="${yy + 4}" text-anchor="end">${opt.fmt(v)}</text>`;
    }
    // 3 evenly spaced ticks prevent date label collisions on multi-day ranges
    for (let i = 0; i <= 2; i++) {
      const t = opt.t0 + (opt.t1 - opt.t0) * (i / 2);
      g += `<text x="${x(t)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}">${fmtT(t, long)}</text>`;
    }
    (opt.annotations || []).forEach(a => {
      const xx = x(a.ts_unix);
      if (xx >= L && xx <= W - R) g += `<line x1="${xx}" x2="${xx}" y1="${T}" y2="${H - B}" stroke="${css('--annot')}" stroke-dasharray="3 3"/>`;
    });

    const slot = (W - L - R) / ((opt.t1 - opt.t0) / 60);
    opt.series.forEach((s, si) => {
      if (opt.kind === 'bar' && slot >= 2) {
        const bw = Math.max(2, slot - (slot > 4 ? 2 : 0));
        s.pts.forEach(([t, v]) => {
          if (v <= 0) {
            g += `<circle cx="${x(t)}" cy="${H - B}" r="1.8" fill="${css('--annot')}" opacity="0.55"/>`;
            return;
          }
          const x0 = x(t) - bw / 2, y0 = y(v), r = Math.min(4, bw / 2, H - B - y0);
          g += `<path d="M${x0},${H - B}V${y0 + r}Q${x0},${y0} ${x0 + r},${y0}H${x0 + bw - r}Q${x0 + bw},${y0} ${x0 + bw},${y0 + r}V${H - B}Z" fill="${s.color}"/>`;
        });
      } else {
        const segs = [];
        let cur = [];
        s.pts.forEach(([t, v]) => {
          if (cur.length && t - cur[cur.length - 1][0] > opt.gap) { segs.push(cur); cur = []; }
          cur.push([t, v]);
        });
        if (cur.length) segs.push(cur);

        segs.forEach(seg => {
          if (seg.length >= 2) {
            let d = '', area = '';
            seg.forEach(([t, v], idx) => {
              const px = x(t), py = y(v);
              if (opt.kind === 'step' && idx > 0) { d += `H${px}`; area += `H${px}`; }
              d += `${idx === 0 ? 'M' : 'L'}${px},${py}`;
              area += `${idx === 0 ? `M${px},${H - B}L` : 'L'}${px},${py}`;
            });
            area += `L${x(seg[seg.length - 1][0])},${H - B}Z`;
            g += `<path d="${area}" fill="url(#g${uid}_${si})"/>`;
            g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`;
          }
          if (seg.length === 1 || s.pts.length <= 45) {
            seg.forEach(([t, v]) => {
              g += `<circle cx="${x(t)}" cy="${y(v)}" r="${seg.length === 1 ? 4.5 : 2.8}" fill="${s.color}" stroke="${css('--surface')}" stroke-width="1.5"/>`;
            });
          }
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
      if (!allT.length) return;
      const r = svg.getBoundingClientRect(), mx = (e.clientX - r.left) * W / r.width;
      const tt = opt.t0 + (mx - L) / (W - L - R) * (opt.t1 - opt.t0);
      let lo = 0, hi = allT.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; allT[m] < tt ? lo = m : hi = m; }
      const best = Math.abs(allT[lo] - tt) < Math.abs(allT[hi] - tt) ? allT[lo] : allT[hi];
      hov.style.display = ''; hov.querySelector('.hx').setAttribute('x1', x(best)); hov.querySelector('.hx').setAttribute('x2', x(best));
      let html = `<div style="color:${css('--ink2')};margin-bottom:3px">${fmtT(best, true)}</div>`;
      opt.series.forEach((s, i) => {
        const v = maps[i].get(best), c = hov.querySelector('.hd' + i);
        if (v !== undefined) {
          c.style.display = ''; c.setAttribute('cx', x(best)); c.setAttribute('cy', y(v));
          html += `<div><span class="dot" style="background:${s.color}"></span> ${s.name} <b>${opt.fmt(v, true)}</b></div>`;
        } else c.style.display = 'none';
      });
      tip.innerHTML = html; tip.style.display = 'block';
      tip.style.left = Math.max(0, Math.min(x(best) * r.width / W + 12, r.width - tip.offsetWidth)) + 'px'; tip.style.top = '4px';
    });
    el.querySelector('.hit').addEventListener('mouseleave', () => { hov.style.display = 'none'; tip.style.display = 'none'; });
  }

  function buildSituationSummary(ins) {
    if (!ins || !ins.states || !ins.states.occupancy) {
      return lang === 'bn'
        ? 'সাম্প্রতিক ১৫ মিনিটের ডেটা নেই — ডিভাইস অনলাইন বা সংযোগ পরীক্ষা করুন।'
        : 'No readings in the last 15 minutes — check board power or Wi-Fi connection.';
    }
    const st = ins.states;
    const occTxt = privacyMode
      ? tWord(st.occupancy.state)
      : `${tWord(st.occupancy.state)}${st.occupancy.people_estimate > 0 ? ` (~${st.occupancy.people_estimate})` : ''}`;
    const pirFault = (ins.quality?.issues || []).some(i => i.code === 'sensor_fault' && i.params?.sensor === 'PIR Motion');
    const faultNote = pirFault ? (lang === 'bn' ? ' · PIR সেন্সর ত্রুটি (আলাদা রাখা হয়েছে)' : ' · PIR fault excluded') : '';
    if (lang === 'bn') {
      return `অবস্থা: ${occTxt} · বাতাস ${tWord(st.air.level)} · শব্দ ${tWord(st.noise.level)} · স্বস্তি ${st.comfort.score}/100${faultNote}`;
    }
    return `Room is ${occTxt} · Air is ${tWord(st.air.level)} · Sound is ${tWord(st.noise.level)} · Comfort ${st.comfort.score}/100${faultNote}`;
  }

  function recGuide(code) {
    const [title, body] = REC_COPY[lang]?.[code] || REC_COPY.en[code] || [code, ''];
    const [action, precaution] = REC_PRECAUTION[lang]?.[code] || REC_PRECAUTION.en[code] || ['', ''];
    return { title, body, action, precaution };
  }

  function renderKpis() {
    const cur = summary?.devices?.find(d => d.device_id === device);
    const l = cur?.latest, sc = cur?.scan;
    const ins = insightsById[device];
    const sigSum = $('#signalsSummary');
    if (sigSum) {
      if (!cur) {
        sigSum.innerHTML = '';
      } else {
        const topRec = ins?.recommendations?.[0];
        const g = topRec ? recGuide(topRec.code) : recGuide(cur.online ? 'all_good' : 'check_sensor');
        const rStatus = ins?.readiness?.status || (cur.online ? 'ready' : 'offline');
        const sev = topRec?.severity || (cur.online ? 'ok' : 'warning');
        const guideHtml = lang === 'bn'
          ? `<ul>
              <li><b>MQ-2 (গ্যাস/ধোঁয়া):</b> বেসলাইনের কাছাকাছি থাকলে নিরাপদ। হঠাৎ ৫০–১০০+ বাড়লে ও না কমলে গ্যাস/ধোঁয়ার সতর্কতা।</li>
              <li><b>MQ-135 (বায়ুর মান):</b> ঘরের বদ্ধতা/VOC/ধুলো বোঝায়। ১.৩৫× বা তার বেশি হলে জানালা খুলুন; স্প্রে করলে সাময়িক স্পাইক দিয়ে নামে।</li>
              <li><b>Sound (KY-038):</b> অডিও রেকর্ড করে না, শুধু শব্দের সর্বোচ্চ তীব্রতা মাপে।</li>
              <li><b>PIR Motion ও SW-420:</b> নড়াচড়া ও কম্পন মাপে। একটানা 60s ও 0 ইভেন্ট দেখালে তার/পট চেক করুন।</li>
              <li><b>Wi-Fi:</b> রুমের রাউটারে থাকা ডিভাইস হ্যাশ করে মানুষের উপস্থিতি অনুমান করে (অ্যাপ ছাড়াই)।</li>
            </ul>`
          : `<ul>
              <li><b>MQ-2 (Gas/Smoke):</b> Safe near boot/clean baseline. Persistent rise (+120 / &gt;1.5×) means check stove/smoke immediately.</li>
              <li><b>MQ-135 (Air/VOC):</b> Measures stuffiness/fumes. &ge;1.35× baseline means ventilate; short peak that drops is likely air freshener/spray.</li>
              <li><b>Sound (KY-038):</b> Measures peak loudness only (no audio recorded).</li>
              <li><b>PIR Motion &amp; SW-420:</b> Detects movement &amp; surface vibration. Continuous 60s with 0 events signals a stuck PIR sensor.</li>
              <li><b>Wi-Fi Occupancy:</b> Salted ARP scan estimates occupants without installing any phone app.</li>
            </ul>`;
        sigSum.innerHTML = `<div class="card rec ${esc(sev)}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
            <div class="rec-title">${esc(g.title)}</div>
            <span class="readiness-pill readiness-${esc(rStatus)}">${esc(tUi('ins.readiness'))}: ${esc(tWord(rStatus))}</span>
          </div>
          <div class="rec-body"><b>${esc(tUi('guide.happening'))}:</b> ${esc(buildSituationSummary(ins))}</div>
          ${g.action ? `<div class="rec-body"><b>${esc(tUi('guide.action'))}:</b> ${esc(g.action)}</div>` : ''}
          ${g.precaution ? `<div class="precaution-box ${esc(sev)}"><b>${esc(tUi('guide.precaution'))}:</b> ${esc(g.precaution)}</div>` : ''}
          <details class="why"><summary>${esc(tUi('guide.sensor_help'))}</summary>${guideHtml}</details>
        </div>`;
      }
    }

    if (!cur || !l) { $('#kpis').innerHTML = ''; return; }
    const st = ins?.states;
    const pirFault = (ins?.quality?.issues || []).some(i => i.code === 'sensor_fault' && i.params?.sensor === 'PIR Motion');
    const mq2Status = st?.air?.gas_alert ? 'GAS ALERT' : (st?.air?.aerosol_like ? 'Brief spike' : 'Safe');
    const airStatus = st?.air ? tWord(st.air.level) : '—';
    const noiseStatus = st?.noise ? tWord(st.noise.level) : '—';
    const motStatus = pirFault ? 'PIR stuck fault' : (l.motion_s > 0 ? 'Active' : 'Still');
    const wifiStatus = privacyMode ? (st?.occupancy ? tWord(st.occupancy.state) : 'Hidden') : (st?.occupancy ? `${tWord(st.occupancy.state)} (~${st.occupancy.people_estimate})` : `RSSI ${cur.last_rssi ?? '—'} dBm`);
    $('#kpis').innerHTML = `
      <div class="card kpi"><div class="k">MQ-2 Gas</div><div class="v">${l.mq2_avg}</div><div class="m">${esc(mq2Status)} · Peak ${l.mq2_max ?? '—'} · Base ${cur.mq2_base ?? '—'}</div></div>
      <div class="card kpi"><div class="k">MQ-135 Air</div><div class="v">${l.mq135_avg}</div><div class="m">${esc(airStatus)} · Peak ${l.mq135_max ?? '—'} · Base ${cur.mq135_base ?? '—'}</div></div>
      <div class="card kpi"><div class="k">Sound Peak</div><div class="v">${l.sound_max ?? '—'}</div><div class="m">${esc(noiseStatus)} · Avg ${l.sound_avg ?? '—'}</div></div>
      <div class="card kpi"><div class="k">Motion / Vib</div><div class="v">${l.motion_s ?? 0}s</div><div class="m">${esc(motStatus)} · ${l.motion_events ?? 0} ev · ${l.vib_events ?? 0} vib</div></div>
      <div class="card kpi"><div class="k">WiFi Occupancy</div><div class="v">${privacyMode ? '—' : (sc ? sc.people_devices : (l.wifi_devices ?? '—'))}</div><div class="m">${esc(wifiStatus)} · RSSI ${cur.last_rssi ?? '—'} dBm</div></div>`;
  }

  function renderLogs() {
    const f = $('#logFilter')?.value || 'all';
    const filtered = ingestRows.filter(r => f === 'all' ? true : f === 'ok' ? r.status >= 200 && r.status < 300 : r.status >= 400);
    $('#ingestLogs tbody').innerHTML = filtered.map(r => {
      const cls = r.status >= 200 && r.status < 300 ? 'ok' : r.status >= 500 ? 'err' : 'warn';
      const ts = r.created_at ? new Date(r.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—';
      return `<tr><td>${esc(ts)}</td><td><code>${esc(r.device_id || '—')}</code></td><td>${esc(r.ip || '—')}</td><td><span class="pill ${cls}">${r.status}</span></td><td class="n">${r.records ?? 0}</td><td>${esc(r.message || 'OK')}</td></tr>`;
    }).join('') || '<tr><td colspan="6" style="text-align:center;color:var(--ink2);padding:20px">No ingest logs yet</td></tr>';

    $('#readingsLogs tbody').innerHTML = [...lastReadings].reverse().slice(0, 100).map(r => `<tr>
      <td>${fmtFull(r.ts_unix)}</td><td>${esc(r.time_source || '—')}</td>
      <td class="n">${r.mq2_avg ?? '—'} / ${r.mq2_max ?? '—'}</td><td class="n">${r.mq135_avg ?? '—'} / ${r.mq135_max ?? '—'}</td>
      <td class="n">${r.sound_avg ?? '—'} / ${r.sound_max ?? '—'}</td><td class="n">${r.motion_events ?? 0} (${r.motion_s ?? 0}s)</td>
      <td class="n">${r.vib_events ?? 0}</td><td class="n">${r.wifi_devices ?? '—'}</td><td class="n">${r.rssi ?? '—'}</td>
    </tr>`).join('') || '<tr><td colspan="9" style="text-align:center;color:var(--ink2);padding:20px">No readings in this time range</td></tr>';
  }

  async function loadLogs() {
    try { const res = await get('ingest-log?limit=150'); ingestRows = res.rows || []; renderLogs(); } catch {}
  }

  // ---------- Insights (4 HCI Tiers + Study Scenarios + HITL) ----------
  function renderEvidence(ev) {
    if (!ev || !ev.length) return '';
    return '<ul>' + ev.map(e => {
      if (e.signal === 'motion') {
        return lang === 'bn'
          ? `<li><b>নড়াচড়া (PIR):</b> ${e.of} মিনিটের মধ্যে ${e.value} মিনিট সক্রিয় (${e.events ?? 0}টি ইভেন্ট)</li>`
          : `<li><b>Motion (PIR):</b> ${e.value}/${e.of} min active (${e.events ?? 0} event(s), ${e.votes ? 'occupied' : 'still'})</li>`;
      }
      if (e.signal === 'vibration') {
        return lang === 'bn'
          ? `<li><b>কম্পন (SW-420):</b> ${e.value}টি ইভেন্ট (${e.votes ? 'সক্রিয়' : 'শান্ত'})</li>`
          : `<li><b>Vibration (SW-420):</b> ${e.value} event(s) (${e.votes ? 'active' : 'still'})</li>`;
      }
      if (e.signal === 'sound') {
        const baseTxt = e.baseline ? (lang === 'bn' ? ` বনাম শান্ত বেসলাইন ${e.baseline}` : ` vs quiet baseline ${e.baseline}`) : '';
        const ratioTxt = e.ratio ? ` (${e.ratio}×)` : '';
        return lang === 'bn'
          ? `<li><b>শব্দ (KY-038):</b> ${e.value}${e.unit ? ' / ' + e.of + ' মিনিট' : ''}${baseTxt}${ratioTxt}${e.spike_ratio ? `, স্পাইক ${e.spike_ratio}×` : ''}</li>`
          : `<li><b>Sound (KY-038):</b> ${e.value} ${e.unit ? e.unit + '/' + e.of : ''}${baseTxt}${ratioTxt}${e.spike_ratio ? `, spike ${e.spike_ratio}×` : ''}</li>`;
      }
      if (e.signal === 'wifi') {
        if (privacyMode) {
          return lang === 'bn'
            ? `<li><b>ওয়াইফাই উপস্থিতি:</b> ${e.votes ? 'অতিরিক্ত ডিভাইস শনাক্ত' : 'স্বাভাবিক'} (${tUi('ins.privacy_hidden')})</li>`
            : `<li><b>Wi-Fi Presence:</b> ${e.votes ? 'extra device detected' : 'baseline only'} (${tUi('ins.privacy_hidden')})</li>`;
        }
        const guestTxt = e.new_devices != null ? (lang === 'bn' ? ` · ${e.new_devices}টি নতুন` : ` · ${e.new_devices} new`) : '';
        return lang === 'bn'
          ? `<li><b>ওয়াইফাই:</b> ${e.value}টি ডিভাইস (ফ্লোর ${e.baseline ?? 0}${guestTxt})</li>`
          : `<li><b>Wi-Fi:</b> ${e.value} device(s) (floor ${e.baseline ?? 0}${guestTxt})</li>`;
      }
      if (e.signal === 'mq135' || e.signal === 'mq2') {
        const pct = e.baseline ? Math.min(100, Math.round(e.value / Math.max(1, e.baseline * 2) * 100)) : 0;
        const bPct = e.baseline ? 50 : 0;
        const tailTxt = e.tail != null ? (lang === 'bn' ? `, শেষ ৩ মিনিট গড় ${e.tail}` : `, last 3m avg ${e.tail}`) : '';
        const trTxt = e.trend_per_10min ? (lang === 'bn' ? `, প্রবণতা ${e.trend_per_10min > 0 ? '+' : ''}${e.trend_per_10min}/১০মি` : `, trend ${e.trend_per_10min > 0 ? '+' : ''}${e.trend_per_10min}/10m`) : '';
        return `<li><b>${e.signal.toUpperCase()}:</b> ${e.value}${e.baseline ? ` vs baseline ${e.baseline} (${e.ratio}×)` : ''}${tailTxt}${trTxt}
          ${e.baseline ? `<div class="cmp"><span class="bar"><i style="width:${pct}%"></i><b style="left:${bPct}%"></b></span><span>baseline</span></div>` : ''}</li>`;
      }
      if (e.signal === 'comfort') {
        return lang === 'bn'
          ? `<li><b>স্বস্তি স্কোর:</b> ${e.value}/100 (বায়ু: ${tWord(e.air || 'good')}, শব্দ: ${tWord(e.noise || 'quiet')})</li>`
          : `<li><b>Comfort Score:</b> ${e.value}/100 (air: ${e.air || 'good'}, noise: ${e.noise || 'quiet'})</li>`;
      }
      if (e.signal === 'prior_occupancy') {
        return lang === 'bn'
          ? `<li><b>পূর্ববর্তী অবস্থা:</b> গত ${e.window_min} মিনিটের মধ্যে ${e.active_minutes} মিনিট সক্রিয় ছিল, এখন খালি।</li>`
          : `<li><b>Recent Transition:</b> Active for ${e.active_minutes} min in prior ${e.window_min}m, now empty.</li>`;
      }
      if (e.signal === 'hitl') {
        return lang === 'bn'
          ? `<li><b>ফিডব্যাক সমন্বয়:</b> এই সময়ের জন্য আপনি পূর্বে ${e.count} বার "স্বাভাবিক" মার্ক করেছেন।</li>`
          : `<li><b>HITL Adaptation:</b> Adjusted using ${e.count} prior "Normal here" mark(s) at this hour.</li>`;
      }
      if (e.signal === 'air' || e.signal === 'noise') {
        return `<li><b>${esc(e.signal)}:</b> ${esc(tWord(e.level))} (−${e.penalty})</li>`;
      }
      if (e.z !== undefined && e.code) {
        return lang === 'bn'
          ? `<li><b>রুটিন তুলনা (${esc(e.code)}):</b> বর্তমান ${e.value}, স্বাভাবিক ${e.usual} (${e.days} দিনের গড়, z=${e.z})</li>`
          : `<li><b>Routine Z-Score (${esc(e.code)}):</b> Now ${e.value} vs usual ${e.usual} over ${e.days} days (z=${e.z})</li>`;
      }
      if (e.code) return `<li>${esc((ISSUE_COPY[lang]?.[e.code] || ISSUE_COPY.en[e.code] || (() => e.code))(e.params || {}))}</li>`;
      return `<li>${esc(JSON.stringify(e))}</li>`;
    }).join('') + '</ul>';
  }

  function renderRawTier(res) {
    const l = res.latest;
    const rows = (res.recent_series || []).slice(-15).reverse();
    if (!l && !rows.length) return '<div class="card muted">No recent readings in the last 15 minutes.</div>';
    let html = l ? `<div class="states">
      <div class="card state"><div class="k">MQ-2 Gas</div><div class="v">${l.mq2_avg ?? '—'}</div><div class="m">max ${l.mq2_max ?? '—'}</div></div>
      <div class="card state"><div class="k">MQ-135 Air</div><div class="v">${l.mq135_avg ?? '—'}</div><div class="m">max ${l.mq135_max ?? '—'}</div></div>
      <div class="card state"><div class="k">Sound Peak</div><div class="v">${l.sound_max ?? '—'}</div><div class="m">avg ${l.sound_avg ?? '—'}</div></div>
      <div class="card state"><div class="k">Motion / Vib</div><div class="v">${l.motion_s ?? 0}s</div><div class="m">${l.motion_events ?? 0} ev · ${l.vib_events ?? 0} vib</div></div>
      <div class="card state"><div class="k">Wi-Fi Devices</div><div class="v">${l.wifi_devices ?? '—'}</div><div class="m">1-min summary</div></div>
    </div>` : '';
    if (rows.length) {
      html += `<div class="card tablewrap" style="margin-top:14px"><table><thead><tr>
        <th>Time</th><th class="n">MQ-2 (avg/max)</th><th class="n">MQ-135 (avg/max)</th><th class="n">Sound (avg/max)</th><th class="n">Motion (ev / s)</th><th class="n">Vib</th><th class="n">Wi-Fi</th>
      </tr></thead><tbody>` + rows.map(r => `<tr>
        <td>${fmtT(r.ts_unix, false)}</td>
        <td class="n">${r.mq2_avg ?? '—'} / ${r.mq2_max ?? '—'}</td>
        <td class="n">${r.mq135_avg ?? '—'} / ${r.mq135_max ?? '—'}</td>
        <td class="n">${r.sound_avg ?? '—'} / ${r.sound_max ?? '—'}</td>
        <td class="n">${r.motion_events ?? 0} / ${r.motion_s ?? 0}s</td>
        <td class="n">${r.vib_events ?? 0}</td>
        <td class="n">${r.wifi_devices ?? '—'}</td>
      </tr>`).join('') + '</tbody></table></div>';
    }
    return html;
  }

  function renderDecisionCard(sc) {
    const done = completedScenarios.has(sc.id);
      const list = studySession ? activeStudyScenarios : studyScenarios;
      const isLast = scenarioIdx >= list.length - 1;
    const opts = DECISION_OPTIONS.map(o => `
      <button type="button" class="decision-opt" data-act="${o.id}" aria-pressed="${selectedDecision === o.id}">
        <span>${esc(lang === 'bn' ? o.bn : o.en)}</span>
      </button>`).join('');
    return `<div class="card decision-card" id="decisionCard">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <b>${esc(tUi('dec.title'))}</b>
        ${done ? '<span class="pill ok">Submitted</span>' : ''}
      </div>
      <div class="decision-opts">${opts}</div>
      <div class="controls" style="justify-content:space-between">
        <label style="display:flex;align-items:center;gap:8px;font-size:13px;color:var(--ink2)">
          <span>${esc(tUi('dec.conf'))}</span>
          <input type="range" id="decConf" min="1" max="7" value="5" style="width:130px;padding:0">
          <b id="decConfVal" style="color:var(--ink)">5/7</b>
        </label>
        <div class="controls">
          <span class="err" id="decErr" style="margin:0"></span>
          <button type="button" class="btn" id="decSubmit">${esc(tUi(isLast ? 'dec.finish' : 'dec.submit'))}</button>
        </div>
      </div>
    </div>`;
  }

  function renderInsightsPayload(res, activeScenario = null) {
    const title = activeScenario ? activeScenario.room : (res.room || res.device_id || device);
    $('#insTitle').textContent = `${title} · Tier ${tier} (${I18N[lang]['tier.' + tier] || ''})`;

    if (activeScenario) {
      $('#scenarioNav').hidden = false;
      const scTitle = lang === 'bn' ? activeScenario.title_bn : activeScenario.title_en;
      const scPrompt = lang === 'bn' ? activeScenario.prompt_bn : activeScenario.prompt_en;
      const navBtns = studySession ? '' : `<div class="controls">
        <button class="btn ghost" id="scPrev" type="button" ${scenarioIdx === 0 ? 'disabled' : ''}>← Prev</button>
        <button class="btn ghost" id="scNext" type="button" ${scenarioIdx >= list.length - 1 ? 'disabled' : ''}>Next →</button>
      </div>`;
      $('#scenarioNav').innerHTML = `<div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        <span class="pill ok">${scenarioIdx + 1} / ${list.length}</span>
          <b>${esc(scTitle)}</b>
        </div>
        <div class="muted" style="font-size:13px;margin-top:3px">${esc(scPrompt)}</div>
      </div>${navBtns}`;
      $('#scPrev')?.addEventListener('click', () => { scenarioIdx = Math.max(0, scenarioIdx - 1); selectedDecision = null; loadInsights(); });
      $('#scNext')?.addEventListener('click', () => { scenarioIdx = Math.min(list.length - 1, scenarioIdx + 1); selectedDecision = null; loadInsights(); });
    } else {
      $('#scenarioNav').hidden = true;
    }

    let html = '';
    if (tier === 1) {
      // Tier 1: Pure Raw Telemetry (no quality banner, no inferred states, no advice)
      html += renderRawTier(res);
    } else {
      const q = res.quality || { score: 0, coverage: 0, issues: [] };
      const issuesHtml = (q.issues || []).map(i => (ISSUE_COPY[lang]?.[i.code] || ISSUE_COPY.en[i.code] || (() => i.code))(i.params || {})).join(' · ');
      const rStatus = res.readiness?.status || 'offline';
      html += `<div class="quality ${q.issues?.length ? '' : 'ok'}" style="justify-content:space-between;align-items:center;flex-wrap:wrap">
        <div><b>${esc(tUi('ins.quality'))}: ${Math.round((q.score || 0) * 100)}%</b> (${Math.round((q.coverage || 0) * 100)}% of ${res.window_min || 15}m)
        ${issuesHtml ? `<div style="margin-top:2px">${esc(issuesHtml)}</div>` : ''}</div>
        <span class="readiness-pill readiness-${esc(rStatus)}">${esc(tUi('ins.readiness'))}: ${esc(tWord(rStatus))}</span>
      </div>`;

      const st = res.states || {};
      if (st.occupancy) {
        const showConf = tier >= 4; // Isolate confidence/uncertainty to Tier 4
        const occMeta = privacyMode
          ? (showConf ? `${Math.round(st.occupancy.confidence * 100)}% conf` : tUi('ins.privacy_hidden'))
          : `~${st.occupancy.people_estimate} ${lang === 'bn' ? 'জন' : 'people'}${showConf ? ' · ' + Math.round(st.occupancy.confidence * 100) + '% conf' : ''}`;
        const airMeta = st.air.gas_alert ? 'GAS SPIKE!' : (showConf ? `${Math.round(st.air.confidence * 100)}% conf` : (st.air.aerosol_like ? (lang === 'bn' ? 'সাময়িক স্পাইক' : 'transient spike') : '—'));
        const noiseMeta = `${st.noise.loud_minutes} loud min${showConf ? ' · ' + Math.round(st.noise.confidence * 100) + '% conf' : ''}`;
        html += `<div class="states">
          <div class="card state"><div class="k">${esc(tUi('ins.occupancy'))}</div><div class="v lv-${st.occupancy.state}">${esc(tWord(st.occupancy.state))}</div><div class="m">${esc(occMeta)}</div></div>
          <div class="card state"><div class="k">${esc(tUi('ins.air'))}</div><div class="v lv-${st.air.level}">${esc(tWord(st.air.level))}</div><div class="m">${esc(airMeta)}</div></div>
          <div class="card state"><div class="k">${esc(tUi('ins.noise'))}</div><div class="v lv-${st.noise.level}">${esc(tWord(st.noise.level))}</div><div class="m">${esc(noiseMeta)}</div></div>
          <div class="card state"><div class="k">${esc(tUi('ins.comfort'))}</div><div class="v lv-${st.comfort.level}">${st.comfort.score}/100</div><div class="m">${esc(tWord(st.comfort.level))}</div></div>
        </div>`;
      } else {
        html += '<div class="card muted">No recent readings in the last 15 minutes to infer room states.</div>';
      }

      if (tier >= 3) {
        if (tier >= 4) {
          html += `<div class="card room-guide" style="margin-top:12px"><b>${esc(tUi('guide.happening'))}:</b> ${esc(buildSituationSummary(res))}</div>`;
        }
        const recs = res.recommendations || [];
        html += '<div class="recs">' + recs.map(r => {
          const g = recGuide(r.code);
          const conf = tier >= 4 && r.confidence != null ? `<span class="conf"><span class="meter"><i style="width:${Math.round(r.confidence * 100)}%"></i></span>${Math.round(r.confidence * 100)}%</span>` : '';
          const adaptedBadge = tier >= 4 && r.hitl_adapted ? `<span class="pill ok">${esc(tUi('ins.adapted'))}</span>` : '';
          const actionLine = g.action ? `<div class="rec-body"><b>${esc(tUi('guide.action'))}:</b> ${esc(g.action)}</div>` : '';
          const precautionBox = tier >= 4 && g.precaution
            ? `<div class="precaution-box ${esc(r.severity || 'info')}"><b>${esc(tUi('guide.precaution'))}:</b> ${esc(g.precaution)}</div>`
            : '';
          const why = tier >= 4 && r.evidence?.length ? `<details class="why" data-code="${esc(r.code)}"><summary>${esc(tUi('ins.why'))}</summary>${renderEvidence(r.evidence)}</details>` : '';
          const fbRow = activeScenario ? '' : `<div class="fb"><span>${esc(tUi('ins.helpful'))}</span>
              <button data-v="correct" data-c="${esc(r.code)}" data-sev="${esc(r.severity || 'info')}" data-conf="${r.confidence ?? ''}">${esc(tUi('ins.accurate'))}</button>
              <button data-v="wrong" data-c="${esc(r.code)}" data-sev="${esc(r.severity || 'info')}" data-conf="${r.confidence ?? ''}">${esc(tUi('ins.wrong'))}</button>
              <button data-v="normal" data-c="${esc(r.code)}" data-sev="${esc(r.severity || 'info')}" data-conf="${r.confidence ?? ''}">${esc(tUi('ins.normal'))}</button>
            </div>`;
          return `<div class="card rec ${esc(r.severity || 'info')}">
            <div class="rec-title">${esc(g.title)} ${conf} ${adaptedBadge}</div>
            <div class="rec-body">${esc(g.body)}</div>
            ${actionLine}${precautionBox}${why}${fbRow}
          </div>`;
        }).join('') + '</div>';
      }
    }

    if (studySession && activeScenario) {
      html += renderDecisionCard(activeScenario);
    }

    $('#insBody').innerHTML = html;

    $$('#insBody details.why').forEach(d => d.addEventListener('toggle', () => {
      if (d.open) logEvent('explain_open', { target: d.dataset.code || null });
    }));

    $$('#insBody .fb button[data-v]').forEach(btn => btn.onclick = async () => {
      const row = btn.parentElement;
      row.querySelectorAll('button[data-v]').forEach(b => b.setAttribute('aria-pressed', b === btn));
      const saved = await call('POST', 'study/feedback', {
        participant_code: studySession?.code || null,
        device_id: res.device_id || device,
        tier,
        scenario_id: activeScenario?.id || null,
        insight_code: btn.dataset.c,
        severity: btn.dataset.sev || null,
        confidence: btn.dataset.conf !== '' ? Number(btn.dataset.conf) : null,
        verdict: btn.dataset.v,
        snapshot: { states: res.states, recommendations: res.recommendations },
      }).catch(() => null);
      if (saved && saved.id) {
        row.querySelector('.undo-btn')?.remove();
        const uBtn = document.createElement('button');
        uBtn.type = 'button';
        uBtn.className = 'undo-btn';
        uBtn.textContent = tUi('ins.undo');
        uBtn.onclick = async () => {
          await call('DELETE', `study/feedback/${saved.id}`).catch(() => {});
          logEvent('feedback_undo', { target: btn.dataset.c });
          row.querySelectorAll('button[data-v]').forEach(b => b.setAttribute('aria-pressed', 'false'));
          uBtn.remove();
          if (btn.dataset.v === 'normal' && !activeScenario) {
            await loadInsights();
            if (summary) await loadSummary();
          }
        };
        row.appendChild(uBtn);
      }
      if (btn.dataset.v === 'normal' && !activeScenario) {
        await loadInsights();
        if (summary) await loadSummary();
      }
    });

    if (studySession && activeScenario) {
      scenarioOpenedAt = Date.now();
      logEvent('scenario_view', { target: activeScenario.id });
      $$('#decisionCard .decision-opt').forEach(opt => opt.onclick = () => {
        selectedDecision = opt.dataset.act;
        $$('#decisionCard .decision-opt').forEach(x => x.setAttribute('aria-pressed', x === opt));
        $('#decErr').textContent = '';
      });
      const slider = $('#decConf');
      slider?.addEventListener('input', () => { $('#decConfVal').textContent = slider.value + '/7'; });
      $('#decSubmit')?.addEventListener('click', async () => {
        if (!selectedDecision) { $('#decErr').textContent = tUi('dec.choose'); return; }
        const latencyMs = Math.max(0, Date.now() - scenarioOpenedAt);
        const confVal = Number($('#decConf')?.value || 5);
        await call('POST', 'study/decisions', {
          participant_code: studySession.code,
          tier,
          scenario_id: activeScenario.id,
          device_id: res.device_id,
          selected_action: selectedDecision,
          expected_action: activeScenario.expected_action,
          confidence: confVal,
          latency_ms: latencyMs,
        }).catch(() => {});
        logEvent('decision_submit', { target: activeScenario.id, payload: { selected: selectedDecision, latency_ms: latencyMs, confidence: confVal } });
        completedScenarios.add(activeScenario.id);
        updateStudyBanner();
        selectedDecision = null;
        if (scenarioIdx < activeStudyScenarios.length - 1) {
          scenarioIdx++;
          loadInsights();
        } else {
          openQuestionnaireModal();
        }
      });
    }
  }

  async function loadInsights() {
    if (insightSource === 'scenarios' || studySession) {
      if (!studyScenarios.length) {
        try {
          const data = await get('study/scenarios');
          studyScenarios = data.scenarios || [];
        } catch {
          $('#insBody').innerHTML = '<div class="card muted">Unable to load study scenarios.</div>';
          return;
        }
      }
      const list = studySession
        ? (activeStudyScenarios.length ? activeStudyScenarios : (activeStudyScenarios = seededShuffle(studyScenarios, `${studySession.code}:${tier}`)))
        : studyScenarios;
      if (!list.length) return;
      if (scenarioIdx >= list.length) scenarioIdx = 0;
      const sc = list[scenarioIdx];
      renderInsightsPayload(sc.insights, sc);
      return;
    }

    if (!device) { $('#scenarioNav').hidden = true; $('#insBody').innerHTML = '<div class="card muted">Select a device first.</div>'; return; }
    try {
      const res = await get(`insights?device=${encodeURIComponent(device)}`);
      if (res && res.device_id) {
        insightsById[res.device_id] = res;
        renderOverview();
        renderKpis();
      }
      renderInsightsPayload(res, null);
    } catch {
      $('#insBody').innerHTML = '<div class="card muted">Insights unavailable for this device.</div>';
    }
  }

  // ---------- Overview Room Cards (with Comfort Ring & Hide Support) ----------
  function renderOverview() {
    const s = summary, now = s.server_time;
    const allDevs = s.devices || [];
    const hiddenCount = allDevs.filter(d => hidden.has(d.device_id)).length;
    $('#hiddenBar').style.display = hiddenCount ? 'flex' : 'none';
    $('#hiddenCount').textContent = `${hiddenCount} device(s) hidden`;
    $('#toggleHiddenBtn').textContent = showHidden ? 'Hide hidden devices' : `Show hidden (${hiddenCount})`;

    const visible = allDevs.filter(d => showHidden || !hidden.has(d.device_id));
    $('#rooms').innerHTML = visible.map(d => {
      const l = d.latest, sc = d.scan, isHid = hidden.has(d.device_id);
      const ins = insightsById[d.device_id];
      const st = ins?.states;
      const topRec = ins?.recommendations?.[0];
      const g = topRec ? recGuide(topRec.code) : recGuide(d.online ? 'all_good' : 'check_sensor');
      const rStatus = ins?.readiness?.status || (d.online ? 'ready' : 'offline');
      const pirFault = (ins?.quality?.issues || []).some(i => i.code === 'sensor_fault' && i.params?.sensor === 'PIR Motion');

      const stColor = !d.enabled ? 'var(--annot)' : d.online ? 'var(--good)' : 'var(--crit)';
      const stLabel = !d.enabled ? 'Disabled' : d.online ? 'Online' : 'Offline';
      const comfortScore = d.online && st?.comfort ? st.comfort.score : (d.online && l && d.mq135_base ? Math.max(0, 100 - Math.max(0, Math.round((l.mq135_avg / Math.max(1, d.mq135_base) - 1) * 100))) : (d.online && l ? 85 : 0));
      const ringCol = !d.online ? 'var(--annot)' : comfortScore >= 80 ? 'var(--good)' : comfortScore >= 55 ? 'var(--warn)' : 'var(--crit)';
      const wifiVal = privacyMode ? (st?.occupancy ? tWord(st.occupancy.state) : (sc && sc.people_devices > 0 ? 'Active' : 'Quiet')) : (sc ? sc.people_devices : (l?.wifi_devices ?? '—'));
      const mq2Chip = st?.air?.gas_alert ? 'Alert' : 'Safe';
      const airChip = st?.air ? tWord(st.air.level) : '—';
      const sndChip = st?.noise ? tWord(st.noise.level) : '—';
      const motChip = pirFault ? 'PIR Fault (60s)' : (l && l.motion_s > 0 ? `Motion ${l.motion_s}s` : 'Still');

      return `<div class="card room" data-id="${esc(d.device_id)}" tabindex="0" style="${isHid ? 'opacity:.6' : ''}">
        <div class="room-head">
          <div>
            <div class="room-title">${esc(d.room || d.name || d.device_id)}${isHid ? ' <span class="pill warn">Hidden</span>' : ''}</div>
            <div class="room-sub"><code>${esc(d.device_id)}</code> · <span style="color:${stColor};font-weight:600">${stLabel}</span> · ${d.last_seen_unix ? ago(now - d.last_seen_unix) : 'never'}</div>
            <div style="margin-top:6px"><span class="readiness-pill readiness-${esc(rStatus)}">${esc(tWord(rStatus))}</span></div>
          </div>
          <div class="ring" style="--p:${d.online ? comfortScore : 0};--ring:${ringCol}"><span>${d.online && l ? comfortScore : '—'}</span></div>
        </div>
        ${l ? `<div class="chips">
          <span class="chip">MQ-2: ${l.mq2_avg} (${esc(mq2Chip)})</span>
          <span class="chip">MQ-135: ${l.mq135_avg} (${esc(airChip)})</span>
          <span class="chip">Sound: ${l.sound_max} (${esc(sndChip)})</span>
          <span class="chip">${esc(motChip)}</span>
          <span class="chip">Wi-Fi: ${esc(wifiVal)}</span>
        </div>` : '<div class="muted" style="font-size:13px">Waiting for first sensor push…</div>'}
        <div class="room-guide">
          <div><b>${esc(tUi('guide.happening'))}:</b> ${esc(d.online ? buildSituationSummary(ins) : g.title)}</div>
          <div style="margin-top:4px"><b>${esc(tUi('guide.action'))}:</b> ${esc(g.action || g.body)}</div>
          ${g.precaution ? `<div style="margin-top:4px;color:var(--ink2)"><b>${esc(tUi('guide.precaution'))}:</b> ${esc(g.precaution)}</div>` : ''}
        </div>
        <div class="room-rec" style="justify-content:space-between;align-items:center">
          <span class="sub">${l ? 'Latest ' + ago(now - l.ts_unix) : 'No data yet'}</span>
          <span class="controls">
            <button class="btn ghost r-ins" type="button" style="padding:4px 9px;font-size:12px">Insights</button>
            <button class="btn ghost r-sig" type="button" style="padding:4px 9px;font-size:12px">Signals</button>
            <button class="btn ghost r-hide" type="button" style="padding:4px 9px;font-size:12px">${isHid ? 'Unhide' : 'Hide'}</button>
          </span>
        </div>
      </div>`;
    }).join('') || '<div class="card">No visible devices. Click "Show hidden" above or wait for a board to push.</div>';

    $$('#rooms .room').forEach(card => {
      const id = card.dataset.id;
      card.onclick = e => {
        if (e.target.closest('button')) return;
        device = id; insightSource = 'live'; syncSourceButtons(); renderSummary(); setView('insights');
      };
      card.querySelector('.r-ins').onclick = () => { device = id; insightSource = 'live'; syncSourceButtons(); renderSummary(); setView('insights'); };
      card.querySelector('.r-sig').onclick = () => { device = id; renderSummary(); setView('signals'); };
      card.querySelector('.r-hide').onclick = () => {
        hidden.has(id) ? hidden.delete(id) : hidden.add(id);
        saveHidden(hidden);
        if (device === id && hidden.has(id)) device = '';
        renderSummary();
      };
    });
  }

  // ---------- Study & Questionnaire Modal ----------
  function updateStudyBanner() {
    if (!studySession) return;
    const step = studySession.current_step || 0;
    $('#sbTitle').textContent = `Participant ${studySession.code} · Step ${step + 1} of 4 (Tier ${tier})`;
    $('#sbSub').textContent = `Completed scenarios: ${completedScenarios.size}/${studyScenarios.length || 6}. Finish all scenarios, then complete the questionnaire.`;
    $('#sbDone').textContent = 'Open Questionnaire';
  }

  function openQuestionnaireModal() {
    if (!studySession) return;
    $('#qErr').textContent = '';
    $('#qTitle').textContent = lang === 'bn'
      ? `টিয়ার ${tier} মূল্যায়ন প্রশ্নমালা (${studySession.code})`
      : `Tier ${tier} Evaluation Questionnaire (${studySession.code})`;
    $('#qIntro').textContent = lang === 'bn'
      ? 'সদ্য দেখা ইন্টারফেস স্তর সম্পর্কে প্রতিটি প্রশ্নের উত্তর দিন।'
      : 'Please rate your experience with the interface tier you just used.';
    $('#qSubmit').textContent = lang === 'bn' ? 'জমা দিন ও এগিয়ে যান' : 'Submit & Continue';

    let html = '';
    QUESTIONNAIRE_SCHEMA.forEach(sec => {
      html += `<div class="q-sec">${esc(sec.title[lang] || sec.title.en)}</div>`;
      sec.items.forEach((item, idx) => {
        const name = `${sec.instrument}_${idx}`;
        let radios = `<span style="margin-right:4px">${esc(sec.lo[lang] || sec.lo.en)}</span>`;
        for (let v = 1; v <= sec.max; v++) {
          radios += `<label><input type="radio" name="${name}" value="${v}" required><span>${v}</span></label>`;
        }
        radios += `<span style="margin-left:4px">${esc(sec.hi[lang] || sec.hi.en)}</span>`;
        html += `<div class="q"><p>${idx + 1}. ${esc(item[lang] || item.en)}</p><div class="scale">${radios}</div></div>`;
      });
    });

    $('#qItems').innerHTML = html;
    $('#qModal').classList.add('open');
  }

  function fmtMeanSd(stat, unit = '') {
    if (!stat) return '—';
    return `${stat.mean}${unit} <span class="muted">±${stat.sd}</span>`;
  }

  function openGuideModal() {
    $('#guideTitle').textContent = lang === 'bn'
      ? 'RoomPulse ১-মিনিটের ব্যবহার গাইড'
      : 'RoomPulse 1-Minute Quick Guide';
    $('#guideDoneBtn').textContent = lang === 'bn' ? 'বুঝেছি' : 'Got it';
    $('#guideBody').innerHTML = lang === 'bn'
      ? `<div class="guide-grid">
          <div class="guide-card"><b>১. কোনো অ্যাপ বা ক্যামেরা ছাড়াই</b><br>রুমে থাকা মানুষের ফোনে কোনো অ্যাপ লাগে না। শুধু ড্যাশবোর্ডে ঢুকে রুমের বায়ু, শব্দ, উপস্থিতি ও নিরাপত্তা দেখা যায়।</div>
          <div class="guide-card"><b>২. রঙের মানে (Readiness)</b><br><span class="lv-good">সবুজ</span> = থাকার উপযোগী; <span class="lv-warning">হলুদ</span> = জানালা খোলা বা যাচাই প্রয়োজন; <span class="lv-critical">লাল</span> = জরুরি গ্যাস/ধোঁয়া সতর্কতা।</div>
          <div class="guide-card"><b>৩. ভুল অ্যালার্ট ও Undo</b><br>এয়ার ফ্রেশনার বা মেহমান থাকলে সিস্টেম তা আলাদা করে দেখায়। চাইলে <b>"এখানে স্বাভাবিক"</b> চাপতে পারেন, আর ভুল ক্লিকে <b>↺ Undo</b> চাপুন।</div>
          <div class="guide-card"><b>৪. Simple বনাম Expert মোড</b><br>সাধারণ ব্যবহারের জন্য <b>Simple Mode</b> আর গবেষণা/চার্টের জন্য <b>Expert Mode</b> বেছে নিন।</div>
        </div>`
      : `<div class="guide-grid">
          <div class="guide-card"><b>1. Zero-App &amp; Camera-Free</b><br>Occupants need no mobile app or wearable. The dashboard summarizes air quality, loudness, occupancy, and hazards privately.</div>
          <div class="guide-card"><b>2. Reading Readiness Colors</b><br><span class="lv-good">Green</span> = Ready to stay; <span class="lv-warning">Amber</span> = Ventilate or check sensor; <span class="lv-critical">Red</span> = Urgent gas/smoke check.</div>
          <div class="guide-card"><b>3. False Alarms &amp; Undo</b><br>Transient sprays (air freshener) are separated from gas leaks. Click <b>Normal here</b> to adapt baselines, or <b>↺ Undo</b> if clicked by mistake.</div>
          <div class="guide-card"><b>4. Simple vs. Expert Mode</b><br>Switch to <b>Simple Mode</b> for everyday home/office use, or <b>Expert Mode</b> for raw logs, study tools, and Paper Studio.</div>
        </div>`;
    $('#guideModal').classList.add('open');
  }

  function openConsentModal(p) {
    const l = p.language || lang;
    $('#consentTitle').textContent = l === 'bn'
      ? `অংশগ্রহণের সম্মতিপত্র (${p.code})`
      : `Participant Informed Consent (${p.code})`;
    $('#consentAcceptBtn').textContent = l === 'bn' ? 'আমি সম্মত — শুরু করুন' : 'I Understand & Agree — Begin';
    $('#consentDeclineBtn').textContent = l === 'bn' ? 'বাতিল' : 'Cancel';
    $('#consentBody').innerHTML = l === 'bn'
      ? `<p>আপনি <b>RoomPulse</b>-এর একটি ৪-স্তরের হিউম্যান-কম্পিউটার ইন্টার‍্যাকশন (HCI) গবেষণায় অংশ নিচ্ছেন।</p>
         <ul>
           <li>আপনি ৪টি ইন্টারফেস স্তরের প্রতিটিতে ৬টি রুম দৃশ্যকল্প (সিনারিও) দেখে সিদ্ধান্ত নেবেন এবং সংক্ষিপ্ত প্রশ্নমালা পূরণ করবেন (~১০–১৫ মিনিট)।</li>
           <li>এতে কোনো ক্যামেরা বা অডিও রেকর্ডিং ব্যবহার করা হয় না; আমরা সিস্টেমটি পরীক্ষা করছি, আপনাকে নয়।</li>
           <li>আপনার অংশগ্রহণ সম্পূর্ণ ঐচ্ছিক—যেকোনো সময় <b>Exit Study Mode</b> চেপে বিরতি নিতে বা বের হয়ে যেতে পারবেন।</li>
         </ul>`
      : `<p>You are invited to evaluate <b>RoomPulse</b> across 4 room-monitoring interface tiers.</p>
         <ul>
           <li>In each tier, you will review 6 short room scenarios, choose an action, and complete a brief questionnaire (~10–15 minutes total).</li>
           <li>No cameras or audio recordings are used. Remember: <b>we are testing the interface, not you</b>.</li>
           <li>Participation is voluntary and pseudonymous (<code>${esc(p.code)}</code>); you may exit anytime using <b>Exit Study Mode</b>.</li>
         </ul>`;
    $('#consentModal').classList.add('open');
    $('#consentDeclineBtn').onclick = () => $('#consentModal').classList.remove('open');
    $('#consentAcceptBtn').onclick = () => {
      consentedParticipants.add(p.code);
      $('#consentModal').classList.remove('open');
      launchParticipantTier(p);
    };
  }

  function openQualitativeModal(p) {
    const l = p.language || lang;
    $('#qualErr').textContent = '';
    $('#qualTitle').textContent = l === 'bn'
      ? `অধ্যয়ন-পরবর্তী মতামত ও অভিজ্ঞতা (${p.code})`
      : `Post-Study Interview & Feedback (${p.code})`;
    $('#qualIntro').textContent = l === 'bn'
      ? 'সব ৪টি টিয়ার সম্পন্ন হয়েছে! অনুগ্রহ করে নিচের সংক্ষিপ্ত প্রশ্নগুলোর উত্তর দিন।'
      : 'All 4 interface tiers are complete! Please share brief reflections on your experience.';
    $('#qualSubmitBtn').textContent = l === 'bn' ? 'সংরক্ষণ করে শেষ করুন' : 'Save & Finish Study';
    $('#qualSkipBtn').textContent = l === 'bn' ? 'এড়িয়ে যান' : 'Skip';
    $('#qualFields').innerHTML = l === 'bn'
      ? `<label class="qual-field"><span>কোন ইন্টারফেস টিয়ারটি আপনার কাছে সবচেয়ে সহায়ক মনে হয়েছে?</span>
          <select name="preferred_tier"><option value="4">Tier 4 (ব্যাখ্যাসহ পরামর্শ)</option><option value="3">Tier 3 (শুধু পরামর্শ)</option><option value="2">Tier 2 (সারাংশ)</option><option value="1">Tier 1 (র ডাটা)</option></select></label>
         <label class="qual-field"><span>কেন সেটি সবচেয়ে ভালো লেগেছে? (আর কোন অংশটি বুঝতে সমস্যা হয়েছে?)</span>
          <textarea name="preferred_reason" rows="2" placeholder="যেমন: Why প্রমাণ দেখে এয়ার ফ্রেশনার বনাম গ্যাস বোঝা সহজ হয়েছে..."></textarea></label>
         <label class="qual-field"><span>প্রাইভেসি বা স্বাধীনতা নিয়ে কোনো উদ্বেগ ছিল কি?</span>
          <textarea name="privacy_concern" rows="2" placeholder="ক্যামেরা/অডিও ছাড়া Wi-Fi উপস্থিতি সম্পর্কে আপনার মতামত..."></textarea></label>
         <label class="qual-field"><span>আর কী উন্নতি করলে সিস্টেমটি ব্যবহার করা সহজ হতো?</span>
          <textarea name="improvement_suggestion" rows="2"></textarea></label>
         <label class="qual-field"><span>রিসার্চারের পর্যবেক্ষণ (Think-Aloud নোট, ঐচ্ছিক)</span>
          <textarea name="facilitator_notes" rows="2"></textarea></label>`
      : `<label class="qual-field"><span>Which interface tier felt most helpful overall?</span>
          <select name="preferred_tier"><option value="4">Tier 4 (Advice + Explanation)</option><option value="3">Tier 3 (Advice Only)</option><option value="2">Tier 2 (Summary)</option><option value="1">Tier 1 (Raw Data)</option></select></label>
         <label class="qual-field"><span>Why did you prefer that tier, and what confused you in others?</span>
          <textarea name="preferred_reason" rows="2" placeholder="e.g., Seeing baseline decay helped confirm the air freshener was not a gas leak..."></textarea></label>
         <label class="qual-field"><span>Did anything raise privacy or autonomy concerns?</span>
          <textarea name="privacy_concern" rows="2" placeholder="Thoughts on zero-camera/audio monitoring and Wi-Fi device counts..."></textarea></label>
         <label class="qual-field"><span>What one improvement would increase your trust or ease of use?</span>
          <textarea name="improvement_suggestion" rows="2"></textarea></label>
         <label class="qual-field"><span>Facilitator Think-Aloud Observations (optional)</span>
          <textarea name="facilitator_notes" rows="2"></textarea></label>`;
    $('#qualModal').classList.add('open');
    $('#qualSkipBtn').onclick = () => { $('#qualModal').classList.remove('open'); $('#sbExit').click(); };
    $('#qualForm').onsubmit = async e => {
      e.preventDefault();
      const body = Object.fromEntries(new FormData(e.target));
      if (body.preferred_tier) body.preferred_tier = Number(body.preferred_tier);
      try {
        await call('POST', `study/participants/${encodeURIComponent(p.code)}/qualitative`, body);
        $('#qualModal').classList.remove('open');
        $('#sbExit').click();
      } catch (err) {
        $('#qualErr').textContent = err.message || 'Failed to save interview notes.';
      }
    };
  }

  async function loadStudy() {
    try {
      const s = await get('study');
      $('#participants tbody').innerHTML = (s.participants || []).map(p => {
        const prof = [p.tech_level, p.age_group, p.living_context].filter(Boolean).join(' · ') || '—';
        const qual = p.qualitative_feedback ? '<span class="pill ok">Recorded</span>' : '—';
        return `<tr>
          <td><b>${esc(p.code)}</b></td><td>${esc(p.group || '—')}</td><td>${esc(prof)}</td><td>${esc((p.tier_order || []).join(' → '))}</td>
          <td>${p.completed_at ? 'Done (4/4)' : (p.current_step ?? 0) + '/4'}</td><td>${esc(p.language)}</td><td>${qual}</td>
          <td>${p.completed_at ? '' : `<button class="btn ghost p-go" data-id="${p.id}" style="padding:4px 10px;font-size:12px">Launch</button>`}</td>
        </tr>`;
      }).join('') || '<tr><td colspan="8" class="muted">No participants yet</td></tr>';

      $('#resultsTable tbody').innerHTML = (s.by_tier || []).map(r => `<tr>
        <td>Tier ${r.tier}</td><td>${r.n}</td>
        <td>${r.decisions?.accuracy_pct != null ? r.decisions.accuracy_pct + '%' : '—'}</td>
        <td>${r.decisions?.false_alarm_accuracy_pct != null ? r.decisions.false_alarm_accuracy_pct + '%' : '—'}</td>
        <td>${r.decisions?.fault_accuracy_pct != null ? r.decisions.fault_accuracy_pct + '%' : '—'}</td>
        <td>${r.decisions?.latency_ms ? Math.round(r.decisions.latency_ms.mean) + '±' + Math.round(r.decisions.latency_ms.sd) + 'ms' : '—'}</td>
        <td>${fmtMeanSd(r.sus)}</td><td>${fmtMeanSd(r.trust)}</td>
        <td>${fmtMeanSd(r.understanding)}</td>
        <td>${fmtMeanSd(r.workload)}</td><td>${fmtMeanSd(r.privacy)}</td>
        <td>${fmtMeanSd(r.seq)}</td><td>${fmtMeanSd(r.seconds, 's')}</td>
        <td>${r.feedback ? r.feedback.correct + '/' + r.feedback.total : '0/0'}</td><td>${r.explain_opens ?? 0}</td>
      </tr>`).join('') || '<tr><td colspan="15" class="muted">No responses yet</td></tr>';

      $$('.p-go').forEach(b => b.onclick = () => {
        const p = s.participants.find(x => String(x.id) === b.dataset.id);
        if (p) startParticipantSession(p);
      });

      if ($('#thematicParticipant')) {
        $('#thematicParticipant').innerHTML = (s.participants || []).map(p => `<option value="${p.id}">${esc(p.code)}</option>`).join('');
      }
      if ($('#thematicTable tbody')) {
        $('#thematicTable tbody').innerHTML = (s.thematic || []).map(t => `<tr>
          <td><b>${esc(t.theme)}</b></td>
          <td class="n">${t.count}</td>
          <td class="n">${t.participants}</td>
          <td><div>${(t.codes || []).map(c => `<code>${esc(c)}</code>`).join(' ')}</div>
              ${(t.quotes || []).map(q => `<div class="sub" style="margin-top:3px">"${esc(q)}"</div>`).join('')}</td>
        </tr>`).join('') || '<tr><td colspan="4" class="muted">No thematic codes yet</td></tr>';
      }
    } catch {}
  }

  function startParticipantSession(p) {
    if ((p.current_step || 0) === 0 && !consentedParticipants.has(p.code)) {
      openConsentModal(p);
      return;
    }
    launchParticipantTier(p);
  }

  function launchParticipantTier(p) {
    studySession = p;
    lang = p.language || 'en';
    insightSource = 'scenarios';
    scenarioIdx = 0;
    selectedDecision = null;
    completedScenarios = new Set();
    document.body.classList.remove('simple-mode');
    document.body.classList.add('participant');
    const step = p.current_step || 0;
    tier = (p.tier_order || [1, 2, 3, 4])[step] || 4;
    activeStudyScenarios = studyScenarios.length ? seededShuffle(studyScenarios, `${p.code}:${tier}`) : [];
    tierOpenedAt = Date.now();
    applyI18n();
    syncSourceButtons();
    $('#studyBanner').hidden = false;
    updateStudyBanner();
    logEvent('tier_start', { target: 'tier_' + tier });
    setView('insights', false, false);
  }

  function syncSourceButtons() {
    $$('#sourceSeg button').forEach(x => x.setAttribute('aria-pressed', x.dataset.src === insightSource));
  }

  // ---------- Series & Summary ----------
  async function loadSeries() {
    if (!device) return;
    const t1 = Math.floor(Date.now() / 1000), t0 = t1 - minutes * 60;
    const q = `device=${encodeURIComponent(device)}&from=${t0}&to=${t1}`;
    const [d, a] = await Promise.all([get(`readings?${q}&limit=100000`), get(`annotations?from=${t0}&to=${t1}`)]);
    const rows = d.rows || [], an = a.rows || [], gap = 900, n = v => Math.round(v);
    lastReadings = rows;
    const pts = (k, min = -Infinity) => rows.filter(r => r[k] !== null && Number(r[k]) >= min).map(r => [Number(r.ts_unix), Number(r[k])]);
    const gasPeak = Math.max(0, ...pts('mq2_avg', 0).map(p => p[1]), ...pts('mq135_avg', 0).map(p => p[1]));
    drawChart($('#c-gas'), { label: 'Gas', t0, t1, kind: 'line', gap, annotations: an, yMax: Math.min(1023, niceMax(gasPeak * 1.25, 50)), fmt: n, series: [
      { name: 'MQ-2', color: css('--s1'), pts: pts('mq2_avg') }, { name: 'MQ-135', color: css('--s2'), pts: pts('mq135_avg') }] });
    const snd = pts('sound_max', 0);
    drawChart($('#c-sound'), { label: 'Sound', t0, t1, kind: 'line', gap, annotations: an, fmt: n,
      yMax: niceMax(Math.max(0, ...snd.map(p => p[1])), 50), series: [{ name: 'Peak', color: css('--s1'), pts: snd }] });
    drawChart($('#c-motion'), { label: 'Motion', t0, t1, kind: 'bar', gap, annotations: an, yMax: 60,
      fmt: (v, tip) => tip ? n(v) + ' s' : n(v), series: [{ name: 'Motion', color: css('--s1'), pts: pts('motion_s', 0) }] });
    const wifi = pts('wifi_devices', 0);
    drawChart($('#c-wifi'), { label: 'WiFi devices', t0, t1, kind: 'step', gap: 900, annotations: an, fmt: n,
      yMax: niceMax(Math.max(0, ...wifi.map(p => p[1])) + 1, 3), series: [{ name: 'Devices', color: css('--s3'), pts: wifi }] });
    const vib = pts('vib_events', 0);
    drawChart($('#c-vib'), { label: 'Vibration', t0, t1, kind: 'bar', gap, annotations: an, fmt: n,
      yMax: niceMax(Math.max(0, ...vib.map(p => p[1])), 3), series: [{ name: 'Events', color: css('--s2'), pts: vib }] });
    $('#exReadings').href = `${base}/data/readings?format=csv&${q}`;
    $('#exScans').href = `${base}/data/wifi-scans?format=csv&${q}`;
    if ($('#exPdf')) $('#exPdf').href = `${base}/data/report?${q}`;
    if ($('#sigCsv')) $('#sigCsv').href = `${base}/data/readings?format=csv&${q}`;
    if ($('#sigScans')) $('#sigScans').href = `${base}/data/wifi-scans?format=csv&${q}`;
    if ($('#sigPdf')) $('#sigPdf').href = `${base}/data/report?${q}`;
    renderLogs();
  }

  function renderSummary() {
    const s = summary, now = s.server_time, sel = $('#device');
    const visible = s.devices.filter(d => showHidden || !hidden.has(d.device_id));
    if ((!device || (!showHidden && hidden.has(device))) && visible.length) device = visible[0].device_id;
    else if (!device && s.devices.length) device = s.devices[0].device_id;

    sel.innerHTML = visible.map(d => `<option value="${esc(d.device_id)}" ${d.device_id === device ? 'selected' : ''}>${esc(d.name || d.device_id)}${d.room ? ' · ' + esc(d.room) : ''}</option>`).join('');
    const cur = s.devices.find(d => d.device_id === device);
    $('#devname').textContent = cur ? '— ' + (cur.name || cur.device_id) + (cur.room ? ', ' + cur.room : '') : '';
    if (cur && !$('#noteRoom').value) $('#noteRoom').value = cur.room || '';

    renderOverview();
    renderKpis();

    $('#devices tbody').innerHTML = s.devices.map(d => {
      const isHid = hidden.has(d.device_id);
      return `<tr data-id="${esc(d.device_id)}" style="${isHid ? 'opacity:.6' : ''}">
        <td><code>${esc(d.device_id)}</code></td><td><input class="f-name" value="${esc(d.name)}" aria-label="Name"></td>
        <td><input class="f-room" value="${esc(d.room)}" placeholder="e.g. Lab 304" aria-label="Room"></td>
        <td><span class="badge"><span class="dot" style="background:${d.online ? 'var(--good)' : 'var(--crit)'}"></span>${d.online ? 'Online' : 'Offline'}</span></td>
        <td>${d.last_seen_unix ? ago(now - d.last_seen_unix) : '—'}</td><td class="n">${d.last_rssi ?? '–'}</td><td>${esc(d.fw)}</td>
        <td><label><input type="checkbox" class="f-en" ${d.enabled ? 'checked' : ''}> on</label></td>
        <td class="controls"><button class="btn ghost f-save">Save</button><button class="btn ghost f-hide" type="button">${isHid ? 'Unhide' : 'Hide'}</button><span class="ok"></span></td></tr>`;
    }).join('');
    $$('.f-save').forEach(b => b.onclick = async () => {
      const tr = b.closest('tr');
      await call('PATCH', 'devices/' + encodeURIComponent(tr.dataset.id), {
        name: tr.querySelector('.f-name').value, room: tr.querySelector('.f-room').value, enabled: tr.querySelector('.f-en').checked,
      });
      tr.querySelector('.ok').textContent = 'Saved'; loadSummary();
    });
    $$('.f-hide').forEach(b => b.onclick = () => {
      const id = b.closest('tr').dataset.id;
      hidden.has(id) ? hidden.delete(id) : hidden.add(id);
      saveHidden(hidden);
      if (device === id && hidden.has(id)) device = '';
      renderSummary();
    });

    const on = visible.filter(d => d.online).length;
    $('#sub').textContent = `${visible.length} active device(s), ${on} online · auto-refresh every 60s`;
    $('#counts').textContent = `${s.counts.readings.toLocaleString()} readings · ${s.counts.wifi_scans.toLocaleString()} WiFi scans · ${s.counts.annotations} notes`;
    if (device) {
      const t1 = Math.floor(Date.now() / 1000), t0 = t1 - minutes * 60;
      const q = `device=${encodeURIComponent(device)}&from=${t0}&to=${t1}`;
      $('#exReadings').href = `${base}/data/readings?format=csv&${q}`;
      $('#exScans').href = `${base}/data/wifi-scans?format=csv&${q}`;
      if ($('#exPdf')) $('#exPdf').href = `${base}/data/report?${q}`;
      if ($('#sigCsv')) $('#sigCsv').href = `${base}/data/readings?format=csv&${q}`;
      if ($('#sigScans')) $('#sigScans').href = `${base}/data/wifi-scans?format=csv&${q}`;
      if ($('#sigPdf')) $('#sigPdf').href = `${base}/data/report?${q}`;
    }
  }

  async function loadSummary() {
    const editing = document.activeElement && document.activeElement.closest('#devices');
    const [sumRes, insRes] = await Promise.all([
      get('summary'),
      get('insights').catch(() => ({ rooms: [] })),
    ]);
    summary = sumRes;
    insightsById = {};
    (insRes.rooms || []).forEach(r => { if (r && r.device_id) insightsById[r.device_id] = r; });
    if (!editing) renderSummary();
  }

  async function refreshAll() {
    await Promise.all([loadSummary(), loadLogs()]);
    await Promise.all([loadSeries(), loadInsights()]);
  }

  // ---------- Events ----------
  $$('.app-nav [role=tab]').forEach(el => el.onclick = e => {
    e.preventDefault();
    setView(el.dataset.view, true);
  });
  $$('.page-jumps button[data-jump]').forEach(b => b.onclick = () => setView(b.dataset.jump, true));
  $('#pageBackBtn')?.addEventListener('click', () => {
    const prev = viewHistory.pop();
    setView(prev || 'overview', true, false);
  });
  window.addEventListener('hashchange', () => setView(viewFromHash(), false, false));
  window.addEventListener('popstate', () => setView(viewFromHash(), false, false));

  $$('#tierSeg button').forEach(b => b.onclick = () => {
    $$('#tierSeg button').forEach(x => x.setAttribute('aria-pressed', x === b));
    tier = +b.dataset.tier; loadInsights();
  });
  $$('#sourceSeg button').forEach(b => b.onclick = () => {
    insightSource = b.dataset.src;
    syncSourceButtons();
    loadInsights();
  });
  $$('#range button').forEach(b => b.onclick = () => {
    $$('#range button').forEach(x => x.setAttribute('aria-pressed', x === b));
    minutes = +b.dataset.m; loadSeries();
  });
  $$('#logTabs button').forEach(b => b.onclick = () => {
    $$('#logTabs button').forEach(x => x.setAttribute('aria-pressed', x === b));
    logTab = b.dataset.tab;
    $('#panel-ingest').style.display = logTab === 'ingest' ? '' : 'none';
    $('#panel-readings').style.display = logTab === 'readings' ? '' : 'none';
    $('#logFilter').style.display = logTab === 'ingest' ? '' : 'none';
  });

  $('#modeBtn')?.addEventListener('click', () => {
    uiMode = uiMode === 'simple' ? 'expert' : 'simple';
    try { localStorage.setItem('rp_ui_mode', uiMode); } catch {}
    applyUiMode();
    if (activeView === 'insights') loadInsights();
  });
  $('#helpBtn')?.addEventListener('click', openGuideModal);
  $('#openGuideBannerBtn')?.addEventListener('click', openGuideModal);
  $('#guideCloseBtn')?.addEventListener('click', () => $('#guideModal').classList.remove('open'));
  $('#guideDoneBtn')?.addEventListener('click', () => {
    try { localStorage.setItem('rp_onboarded', '1'); } catch {}
    $('#onboardBanner').hidden = true;
    $('#guideModal').classList.remove('open');
  });
  $('#dismissOnboardBtn')?.addEventListener('click', () => {
    try { localStorage.setItem('rp_onboarded', '1'); } catch {}
    $('#onboardBanner').hidden = true;
  });
  $('#toggleHiddenBtn').onclick = () => { showHidden = !showHidden; renderSummary(); };
  $('#privacyBtn').onclick = () => {
    privacyMode = !privacyMode;
    logEvent('privacy_toggle', { target: privacyMode ? 'summary' : 'detailed' });
    applyI18n();
    if (summary) renderOverview();
    renderKpis();
    if (activeView === 'insights') loadInsights();
  };
  $('#langBtn').onclick = () => {
    lang = lang === 'en' ? 'bn' : 'en';
    applyI18n();
    updateNavBar();
    if (summary) renderSummary();
    loadInsights();
  };
  let liveTimer = null;
  if ($('#livePlotBtn')) {
    $('#livePlotBtn').onclick = () => {
      const btn = $('#livePlotBtn');
      const on = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', on);
      btn.textContent = on ? 'Live Plotter: ON (5s)' : 'Live Plotter: OFF';
      btn.classList.toggle('ghost', !on);
      clearInterval(liveTimer);
      if (on) {
        refreshAll();
        liveTimer = setInterval(() => { if (activeView === 'signals') refreshAll(); }, 5000);
      }
    };
  }

  // ---------- USB Web Serial Plotter ----------
  let usbPort = null, usbReader = null, usbKeepReading = false;
  const USB_MAX = 120;
  const usbData = { mq2: [], mq135: [], sound: [], motion: [], vib: [] };
  const USB_COLS = [['mq2', '#2563eb'], ['mq135', '#f97316'], ['sound', '#10b981'], ['motion', '#8b5cf6'], ['vib', '#ef4444']];

  function drawUsbPlot() {
    const cv = $('#usbCanvas');
    if (!cv || !cv.clientWidth) return;
    const dpr = window.devicePixelRatio || 1;
    const w = cv.width = cv.clientWidth * dpr, h = cv.height = 210 * dpr;
    const cx = cv.getContext('2d');
    cx.clearRect(0, 0, w, h);
    const allVals = USB_COLS.flatMap(([k]) => usbData[k]);
    const yMax = Math.max(100, ...allVals, 1023);
    const y = v => h - 10 * dpr - (v / yMax) * (h - 20 * dpr);
    cx.strokeStyle = css('--grid') || '#e2e8f0';
    cx.lineWidth = dpr;
    [0.25, 0.5, 0.75, 1].forEach(f => {
      const yy = y(yMax * f);
      cx.beginPath(); cx.moveTo(0, yy); cx.lineTo(w, yy); cx.stroke();
    });
    USB_COLS.forEach(([k, col]) => {
      const arr = usbData[k];
      if (arr.length < 2) return;
      cx.strokeStyle = col;
      cx.lineWidth = 2 * dpr;
      cx.beginPath();
      arr.forEach((v, i) => {
        const x = (i / (USB_MAX - 1)) * w;
        i ? cx.lineTo(x, y(v)) : cx.moveTo(x, y(v));
      });
      cx.stroke();
    });
  }

  function parseUsbLine(line) {
    const m1 = line.match(/MQ2:(\d+),MQ135:(\d+),Sound:(\d+),Motion:(\d+),Vib:(\d+)/i);
    const m2 = !m1 && line.match(/mq2=(\d+)\s+mq135=(\d+)\s+sound=(\d+)\s+motion=(\d+).*?vib=(\d+)/i);
    const m = m1 || m2;
    if (!m) return;
    const vals = { mq2: +m[1], mq135: +m[2], sound: +m[3], motion: +m[4], vib: +m[5] };
    $('#uMq2').textContent = vals.mq2;
    $('#uMq135').textContent = vals.mq135;
    $('#uSnd').textContent = vals.sound;
    $('#uMot').textContent = vals.motion;
    $('#uVib').textContent = vals.vib;
    USB_COLS.forEach(([k]) => {
      usbData[k].push(vals[k]);
      if (usbData[k].length > USB_MAX) usbData[k].shift();
    });
    drawUsbPlot();
  }

  async function disconnectUsb() {
    usbKeepReading = false;
    try { if (usbReader) await usbReader.cancel(); } catch {}
    try { if (usbPort) await usbPort.close(); } catch {}
    usbReader = null; usbPort = null;
    if ($('#usbConnectBtn')) $('#usbConnectBtn').textContent = 'Connect USB';
    if ($('#usbPlotStatus')) $('#usbPlotStatus').textContent = 'Disconnected.';
  }

  async function connectUsb() {
    if (!('serial' in navigator)) {
      $('#usbPlotStatus').textContent = 'Web Serial API requires Chrome or Edge over HTTPS.';
      return;
    }
    if (usbPort) { await disconnectUsb(); return; }
    try {
      usbPort = await navigator.serial.requestPort();
      await usbPort.open({ baudRate: 115200 });
      usbKeepReading = true;
      $('#usbConnectBtn').textContent = 'Disconnect USB';
      $('#usbPlotStatus').textContent = 'Connected at 115200 baud — streaming live…';
      const decoder = new TextDecoderStream();
      usbPort.readable.pipeTo(decoder.writable).catch(() => {});
      usbReader = decoder.readable.getReader();
      let buf = '';
      while (usbKeepReading) {
        const { value, done } = await usbReader.read();
        if (done) break;
        buf += value;
        const lines = buf.split(/\r?\n/);
        buf = lines.pop() || '';
        lines.forEach(l => parseUsbLine(l.trim()));
      }
    } catch (err) {
      $('#usbPlotStatus').textContent = 'USB error: ' + (err?.message || err);
      await disconnectUsb();
    }
  }

  if ($('#usbPlotBtn')) {
    $('#usbPlotBtn').onclick = () => {
      const card = $('#usbPlotCard');
      const show = card.style.display === 'none';
      card.style.display = show ? '' : 'none';
      if (show) drawUsbPlot();
    };
  }
  if ($('#usbConnectBtn')) $('#usbConnectBtn').onclick = connectUsb;
  if ($('#usbClearBtn')) $('#usbClearBtn').onclick = () => {
    USB_COLS.forEach(([k]) => { usbData[k] = []; });
    drawUsbPlot();
  };
  $('#logFilter').onchange = renderLogs;
  $('#refreshBtn').onclick = refreshAll;
  $('#device').onchange = e => { device = e.target.value; renderSummary(); loadSeries(); loadInsights(); };
  $('#note').onsubmit = async e => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    if (body.people === '') delete body.people;
    await call('POST', 'annotations', body);
    e.target.note.value = ''; $('#saved').textContent = 'Saved ' + new Date().toLocaleTimeString();
    loadSeries(); loadSummary();
  };
  $('#newParticipant').onsubmit = async e => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    body.consent = true;
    const p = await call('POST', 'study/participants', body);
    e.target.reset(); loadStudy();
    if (p && p.id) startParticipantSession(p);
  };
  if ($('#thematicForm')) {
    $('#thematicForm').onsubmit = async e => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target));
      await call('POST', `study/participants/${fd.participant_id}/qualitative`, {
        thematic_codes: [{ code: fd.code, theme: fd.theme, quote: fd.quote || null }],
      });
      e.target.code.value = ''; e.target.quote.value = '';
      $('#thematicSaved').textContent = 'Coded ' + new Date().toLocaleTimeString();
      loadStudy();
    };
  }
  $('#sbExit').onclick = () => {
    studySession = null;
    activeStudyScenarios = [];
    insightSource = 'live';
    syncSourceButtons();
    $('#qModal').classList.remove('open');
    $('#consentModal').classList.remove('open');
    $('#qualModal').classList.remove('open');
    document.body.classList.remove('participant');
    $('#studyBanner').hidden = true;
    applyUiMode();
    setView('study');
  };
  $('#sbDone').onclick = () => {
    if (!studySession) return;
    openQuestionnaireModal();
  };
  $('#qCancel')?.addEventListener('click', () => { $('#qModal').classList.remove('open'); });
  $('#qForm').onsubmit = async e => {
    e.preventDefault();
    if (!studySession) return;
    const secs = Math.max(0, Math.round((Date.now() - tierOpenedAt) / 1000));
    const fd = new FormData(e.target);
    const payloads = [];
    for (const sec of QUESTIONNAIRE_SCHEMA) {
      const answers = [];
      for (let idx = 0; idx < sec.items.length; idx++) {
        const val = Number(fd.get(`${sec.instrument}_${idx}`));
        if (!val) { $('#qErr').textContent = 'Please answer all items.'; return; }
        answers.push(val);
      }
      payloads.push({
        participant_code: studySession.code,
        tier,
        instrument: sec.instrument,
        answers,
        seconds_on_tier: secs,
      });
    }
    try {
      await Promise.all(payloads.map(p => call('POST', 'study/questionnaire', p)));
      const res = await call('POST', `study/participants/${encodeURIComponent(studySession.code)}/advance`, {});
      $('#qModal').classList.remove('open');
      if (res && !res.completed_at) startParticipantSession(res);
      else openQualitativeModal(res || studySession);
    } catch (err) {
      $('#qErr').textContent = err.message || 'Failed to save responses.';
    }
  };

  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(loadSeries, 200); });

  applyUiMode();
  try {
    if (!localStorage.getItem('rp_onboarded') && $('#onboardBanner')) $('#onboardBanner').hidden = false;
  } catch {}
  setView(viewFromHash(), false, false);
  refreshAll();
  setInterval(refreshAll, 60000);
})();
