// Copy this file to secrets.h (same folder) and fill in your values.
// secrets.h is ignored by git, so your keys never end up on GitHub.
#pragma once

// Laravel ingest endpoint on your live server
const char* SERVER_URL = "https://YOUR-DOMAIN.com/api/v1/ingest";

// Must equal ROOMSTUDY_INGEST_KEY in the server's .env
const char* INGEST_KEY = "CHANGE-ME";

// Must equal ROOMSTUDY_HASH_SALT in the server's .env (never change during a study)
const char* HASH_SALT  = "hci-room-study-2026";
