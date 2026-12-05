<?php

return [
    // Shared key every sensor board sends in the X-Api-Key header (INGEST_KEY in the firmware)
    'ingest_key' => env('ROOMSTUDY_INGEST_KEY'),

    // Token for reading data from scripts: "Authorization: Bearer <token>"
    'read_token' => env('ROOMSTUDY_READ_TOKEN'),

    // Must equal HASH_SALT in the firmware; anonymises WiFi device MACs. Never change during a study.
    'hash_salt' => env('ROOMSTUDY_HASH_SALT', 'hci-room-study-2026'),

    // New boards register themselves on their first push. Turn off once all boards are installed.
    'auto_register' => (bool) env('ROOMSTUDY_AUTO_REGISTER', true),

    // A device is "online" if it pushed within this many seconds (boards push every 10 min)
    'online_after_s' => (int) env('ROOMSTUDY_ONLINE_AFTER', 900),

    // Secret for the post-deploy hook POST /api/deploy (empty = hook disabled)
    'deploy_token' => env('DEPLOY_TOKEN'),

    // Max records accepted in one push
    'max_records' => 500,

    // Mux channels per board (sent in /api/v1/device-config, firmware >= 2.4.0).
    // Default wiring (WIRING.md): MQ-2 = C1, MQ-135 = C3, Sound = C5.
    // Add an entry only for a board that was wired differently, then press RST on it.
    'default_channels' => ['ch_mq2' => 1, 'ch_mq135' => 3, 'ch_sound' => 5],
    'channels' => [
        'node-753545' => ['ch_mq2' => 3, 'ch_mq135' => 1], // MQ-2 / MQ-135 swapped on the mux
    ],
];
