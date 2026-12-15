# NEARO — ZERO-COST PRODUCT REQUIREMENTS DOCUMENT
**Version:** 2.0  
**Product:** Nearo  
**Tagline:** Find Nearby. Assign Smarter.  
**Cost requirement:** ₹0 — no paid services, subscriptions, API billing, or paid infrastructure.

---

# 1. PRODUCT OVERVIEW

Nearo is a lightweight internal web application for a real estate video production team.

Its purpose is to help operations staff identify the nearest registered realtors to a client's property-shoot location.

The company maintains a database of approximately 50–100 realtors. An administrator uploads their details through an Excel file once. For every new shoot, the operations team enters the client's location and Nearo calculates the distances between that location and all registered realtors.

The application ranks realtors from nearest to farthest. The team manually calls them and records their availability.

## Core workflow

1. Admin uploads the realtor Excel file.
2. Nearo validates and stores the records permanently in Supabase.
3. For a new shoot, the operator pastes the client's Google Maps location link.
4. Nearo extracts coordinates where possible, or asks the operator to enter coordinates manually.
5. Nearo calculates distances to registered realtors.
6. The nearest realtors appear in ascending distance order.
7. The operator opens the location in a maps application, calls the realtor, and updates availability.

**The application must remain usable without any paid API or billing-enabled account.**

# 2. NON-NEGOTIABLE COST CONSTRAINTS

The following restrictions are mandatory:

- Do not use Google Maps API.
- Do not use Google Geocoding API.
- Do not use Google Places API.
- Do not use Mapbox paid APIs.
- Do not use paid geocoding or mapping services.
- Do not use paid hosting, databases, authentication, or storage.
- Do not require a credit card or billing account for any integration.
- Do not introduce paid libraries, subscriptions, or external services.
- Do not implement a feature that silently creates usage-based charges.
- Do not make the application dependent on a free trial or promotional credits.

If an integration requires payment details, it must not be used.

# 3. ZERO-COST TECHNOLOGY STACK

Use the following architecture.

| Layer | Technology | Cost |
|---|---|---:|
| Frontend | React + TypeScript + Vite | Free |
| Styling | Tailwind CSS | Free |
| UI components | shadcn/ui | Free |
| Icons | Lucide React | Free |
| Database | Supabase PostgreSQL Free Plan | ₹0 |
| Authentication | Supabase Auth Free Plan | ₹0 |
| Database access | Supabase JavaScript Client | Free |
| Excel parsing | SheetJS Community Edition | Free |
| Distance calculation | Haversine formula | Free |
| Geocoding | OpenStreetMap Nominatim public service, subject to its usage policy | Free |
| Deployment | Cloudflare Pages Free Plan | ₹0 |
| Source control | GitHub Free | ₹0 |

Use only the free tiers.

Do not use Next.js server infrastructure, a separate FastAPI backend, paid serverless functions, or any backend server that requires a subscription.

## Architecture

Build a static React application deployed on Cloudflare Pages.

The application communicates directly with Supabase using the official Supabase JavaScript client.

Supabase Row Level Security (RLS) protects all database operations.

Excel processing happens inside the browser. Distance calculations happen locally in the browser using stored latitude and longitude values.

Nominatim is used only for deliberate, limited geocoding operations. It must never be treated as an unlimited API.

# 4. IMPORTANT MAP AND LOCATION DESIGN

This project must not require a Google Maps API key.

## 4.1 Client location input

The operator must be able to paste a Google Maps URL.

Support these cases:

**Case A — Coordinates in the URL**

If the URL contains latitude and longitude, extract them directly.

Support common patterns such as:

- `@latitude,longitude`
- `!3dlatitude!4dlongitude`
- Coordinate-based Google Maps query parameters.

Validate that latitude is between -90 and 90 and longitude is between -180 and 180.

**Case B — Short Google Maps URL**

For links such as `maps.app.goo.gl/...`, do not depend on Google APIs or scrape Google Maps pages.

Do not make arbitrary server-side requests to user-provided URLs.

If coordinates cannot be extracted from the pasted URL, show this message:

"Unable to read coordinates from this shortened link. Open the link in Google Maps, copy the expanded location URL, or enter latitude and longitude manually."

Provide manual latitude and longitude fields.

**Case C — Manual coordinates**

Allow the operator to enter latitude and longitude directly.

Provide a validation step and show the coordinates before running the search.

## 4.2 Realtor location input

The Excel file may contain addresses, area names, Google Maps links, or coordinates.

The import process should attempt to identify coordinates from the available information.

Use the OpenStreetMap Nominatim public geocoding service only where needed.

Important Nominatim restrictions:

- Maximum one request per second.
- No autocomplete.
- No repeated bulk geocoding.
- Geocode sequentially, not in parallel.
- Cache every successful result in the database.
- Display appropriate OpenStreetMap attribution.
- Keep the geocoding provider configurable so it can be replaced.
- If geocoding fails or returns an ambiguous result, ask the admin to enter or correct coordinates manually.

For the initial 50–100 realtor records, perform a single controlled import with sequential geocoding. Never geocode the same saved address repeatedly.

Nominatim is a community-operated public service with limited capacity and no availability guarantee. Its usage policy must be followed. Do not assume it provides unlimited or guaranteed commercial service.

Policy: https://operations.osmfoundation.org/policies/nominatim/

## 4.3 Map display

Do not implement a paid embedded map or rely on OpenStreetMap's public tile servers as an unlimited commercial map-hosting service.

Instead, provide location links:

- Open client location in Google Maps.
- Open realtor location in Google Maps.
- Open client location in OpenStreetMap.
- Open realtor location in OpenStreetMap.

Generate these links from coordinates. Opening an external maps website or application does not require a Google Maps API key.

The ranked list and distance calculations are the primary Nearo experience.

# 5. DATABASE DESIGN

Use Supabase PostgreSQL Free Plan.

Create the following tables.

## 5.1 `realtors`

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| external_id | TEXT | Optional Excel reference ID |
| name | TEXT | Realtor name |
| phone | TEXT | Contact number |
| address | TEXT | Registered location |
| latitude | DOUBLE PRECISION | Latitude |
| longitude | DOUBLE PRECISION | Longitude |
| is_active | BOOLEAN | Whether realtor is active |
| created_at | TIMESTAMPTZ | Creation time |
| updated_at | TIMESTAMPTZ | Last update |

Latitude and longitude are required before a realtor can appear in distance searches.

Do not require PostGIS. This MVP uses straightforward coordinate calculations and does not need a spatial database extension.

## 5.2 `shoots`

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| client_name | TEXT | Optional client name |
| client_location_url | TEXT | Original pasted URL |
| client_address | TEXT | Optional resolved address |
| latitude | DOUBLE PRECISION | Client latitude |
| longitude | DOUBLE PRECISION | Client longitude |
| search_radius_km | INTEGER | Selected radius |
| created_at | TIMESTAMPTZ | Shoot creation time |

## 5.3 `shoot_realtor_status`

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key |
| shoot_id | UUID | Reference to shoot |
| realtor_id | UUID | Reference to realtor |
| status | TEXT | Availability status |
| notes | TEXT | Optional call notes |
| updated_at | TIMESTAMPTZ | Last status update |

Availability belongs to a particular shoot, not permanently to the realtor.

Supported statuses:

- Not Contacted
- Available
- Busy
- Unavailable
- No Response

Add appropriate foreign keys and unique constraints to prevent duplicate status records for the same shoot and realtor.

# 6. AUTHENTICATION AND SECURITY

Use Supabase Auth.

Requirements:

- Admin-only access.
- No public registration.
- Create the initial admin account manually through the Supabase dashboard.
- Use email/password authentication.
- Protect every application route.
- Enable Row Level Security on every application table.
- Only authenticated, authorized users can read or modify realtor and shoot records.
- Never expose the Supabase service-role key in frontend code.
- Use only the Supabase project URL and publishable/anon key in the browser.
- Apply RLS policies that restrict access to authenticated users.
- Do not store credentials in source code.

Do not depend on paid email services for account creation. The initial admin can be created manually.

# 7. EXCEL IMPORT MODULE

This is a core feature.

The admin should upload an Excel file containing realtor information.

Supported formats:

- `.xlsx`
- `.xls`
- `.csv`

Expected columns:

| Name | Phone | Address |
|---|---|---|
| Realtor A | 9876543210 | Madhapur, Hyderabad |
| Realtor B | 9876543211 | Gachibowli, Hyderabad |

The importer must support column mapping because Excel headings may differ.

## Import workflow

1. Select and upload the file.
2. Parse it in the browser using SheetJS.
3. Display a preview of the first rows.
4. Let the admin map name, phone, address, latitude, and longitude columns.
5. Validate required fields.
6. Detect duplicate phone numbers.
7. Extract coordinates directly if present.
8. Otherwise, attempt controlled geocoding through Nominatim.
9. Display the geocoding result for review.
10. Allow manual correction of missing or inaccurate coordinates.
11. Show a final import summary.
12. Save approved records to Supabase.

## Import modes

Provide three modes:

**Add:** Add new records without deleting existing realtors.

**Update:** Update matching records using a stable identifier, preferably phone number or external ID.

**Replace:** Replace the entire realtor directory only after explicit confirmation.

Never delete existing data automatically.

## Import results

Display:

- Total rows.
- Successfully imported.
- Updated records.
- Duplicate records.
- Invalid records.
- Missing coordinates.
- Geocoding failures.

The admin must be able to download rejected rows as a CSV for correction.

# 8. REALTOR DIRECTORY

Create a directory page containing:

- Realtor name.
- Phone number.
- Address.
- Active/inactive status.
- Coordinates status.
- Last updated date.

Features:

- Search by name.
- Search by phone.
- Filter active/inactive.
- Add realtor manually.
- Edit realtor.
- Delete realtor with confirmation.
- Enable or disable a realtor.
- Correct latitude and longitude manually.

Never allow an active realtor without valid coordinates to appear in proximity results.

# 9. NEW SHOOT AND NEAREST REALTOR SEARCH

Create a clean workflow for a new shoot.

Input fields:

- Optional client name.
- Google Maps location link.
- Manual latitude.
- Manual longitude.
- Search radius.

Default radius: 10 km.

Available radius options:

- 5 km
- 10 km
- 20 km
- 30 km
- Custom radius

After validating the client coordinates, calculate the distance to every active realtor with valid coordinates.

## Distance calculation

Use the Haversine formula.

Earth radius: 6371 km.

Formula:

`a = sin²(Δφ/2) + cos(φ1) × cos(φ2) × sin²(Δλ/2)`

`c = 2 × atan2(√a, √(1-a))`

`distance = 6371 × c`

All angles must be converted to radians.

Sort results by ascending distance.

Filter results using the selected search radius.

This is straight-line geographic distance, not driving distance.

Always label it as "Approx. straight-line distance".

Do not claim that the nearest realtor by straight-line distance is necessarily the nearest by road.

# 10. SEARCH RESULTS PAGE

Display the nearest realtors in a clean ranked list.

Each result should show:

- Rank number.
- Realtor name.
- Phone number.
- Registered address.
- Distance from client location.
- Availability status.
- Call button.
- Open in Google Maps link.
- Open in OpenStreetMap link.
- Status update control.
- Notes field.

Example:

**1. Realtor A**

Distance: 1.8 km  
Phone: 9876543210  
Status: Not Contacted

[Call Realtor] [Open Location]

**2. Realtor B**

Distance: 3.4 km  
Phone: 9876543211  
Status: Not Contacted

[Call Realtor] [Open Location]

The Call button must use the device's native `tel:` link.

The application must not make calls automatically.

After calling, the operator manually updates the availability status.

Provide quick status buttons to make this workflow fast.

# 11. SHOOT HISTORY

Store previous shoot searches in Supabase.

Display:

- Client name.
- Client location.
- Search date.
- Search radius.
- Number of nearby realtors.
- Availability status summary.

Allow the operator to reopen an old shoot and review its results and call statuses.

Do not automatically overwrite old shoot statuses when a new shoot is created.

# 12. USER INTERFACE

Build a clean, professional, responsive dashboard.

Visual direction:

- Minimal and modern.
- Professional operations dashboard.
- Neutral background.
- Clear typography.
- Subtle borders and shadows.
- Consistent spacing.
- Responsive desktop and mobile layouts.
- No unnecessary animations.

## Main navigation

1. Dashboard
2. New Shoot
3. Realtor Directory
4. Import Excel
5. Shoot History
6. Settings

## Dashboard

Show:

- Total active realtors.
- Realtors with valid coordinates.
- Total shoots.
- Recent shoots.
- Quick action to create a new shoot.

The interface must be easy enough for a non-technical operations employee to use without training.

# 13. ERROR HANDLING AND FALLBACKS

The application must not fail silently.

Handle these cases:

- Invalid Google Maps URL.
- Shortened URL without extractable coordinates.
- Invalid latitude or longitude.
- Nominatim unavailable.
- Geocoding result ambiguous.
- Missing realtor coordinates.
- Duplicate phone number.
- Excel parsing failure.
- Supabase network error.
- Authentication failure.
- No realtors within the selected radius.
- Realtor record deleted while a shoot is being processed.

Provide clear error messages and manual fallback actions.

The application must remain usable when geocoding is temporarily unavailable, provided the necessary coordinates have already been stored.

# 14. ZERO-COST HOSTING AND DEPLOYMENT

Deploy the static React application to Cloudflare Pages Free Plan.

Store persistent data in Supabase Free Plan.

Use the default free deployment URL. Do not purchase a custom domain.

Expected deployment:

- Frontend: Cloudflare Pages.
- Database: Supabase Free Plan.
- Authentication: Supabase Auth Free Plan.
- Source code: GitHub.

Important free-plan limitations:

- Supabase Free projects can be paused after a period of low activity.
- Supabase Free has database, storage, and bandwidth quotas.
- Cloudflare Pages has free-plan limits.
- Public Nominatim service has strict usage limits and no uptime guarantee.
- Free services may change their terms or limits.

The application must show a useful connection error if Supabase is paused or unavailable. Data must remain in Supabase when a project is paused, but the application cannot access it until the project is restored.

Do not add a paid fallback service.

# 15. ENVIRONMENT VARIABLES

Use:

`VITE_SUPABASE_URL=`

`VITE_SUPABASE_ANON_KEY=`

Do not include Google Maps API keys or paid-service credentials.

The public Supabase key is safe to use in the frontend only when RLS is correctly configured.

Never commit `.env` files.

Provide `.env.example`.

# 16. PROJECT STRUCTURE

Use a maintainable structure similar to:

`src/`
- `components/`
- `components/ui/`
- `pages/`
- `layouts/`
- `hooks/`
- `lib/`
- `lib/supabase.ts`
- `lib/distance.ts`
- `lib/maps-url-parser.ts`
- `lib/geocoding.ts`
- `lib/excel-parser.ts`
- `services/`
- `types/`
- `utils/`

`supabase/`
- `migrations/`
- `seed.sql`

Include:

- Database migration scripts.
- RLS policies.
- TypeScript types.
- Reusable UI components.
- Input validation.
- Error handling.
- README with complete setup instructions.

# 17. TESTING REQUIREMENTS

Test the following:

**Excel import**
- Valid Excel file.
- Invalid file.
- Missing phone number.
- Duplicate phone number.
- Existing realtor update.
- Replace confirmation.
- Missing coordinates.
- Geocoding failure.

**Location handling**
- Google Maps URL with coordinates.
- Google Maps URL with query parameters.
- Shortened URL fallback.
- Invalid coordinates.
- Manual coordinate entry.

**Distance**
- Correct Haversine calculation.
- Correct nearest-first sorting.
- Search radius filtering.
- No results within radius.
- Inactive realtor exclusion.

**Availability**
- All five statuses.
- Status persistence.
- Shoot-specific status isolation.
- Call link generation.

**Security**
- Unauthenticated access blocked.
- RLS policies enforced.
- No service-role key in frontend bundle.
- No public data modification.

# 18. IMPLEMENTATION PHASES

Build the project in this order.

**Phase 1 — Foundation**
- Create React + TypeScript + Vite project.
- Configure Tailwind and shadcn/ui.
- Configure Supabase.
- Create database schema and RLS.
- Implement authentication.

**Phase 2 — Realtor management**
- Build realtor directory.
- Build manual realtor creation and editing.
- Implement Excel import and preview.
- Implement validation and duplicate detection.
- Implement coordinate management.

**Phase 3 — Location processing**
- Implement Google Maps URL parsing.
- Implement manual coordinate entry.
- Implement controlled Nominatim geocoding.
- Cache geocoding results.
- Implement Haversine distance calculation.

**Phase 4 — Shoot workflow**
- Build new shoot form.
- Implement nearest realtor ranking.
- Build ranked result list.
- Add call links and external map links.
- Implement availability tracking.

**Phase 5 — History and dashboard**
- Build dashboard.
- Build shoot history.
- Add search and filters.
- Add responsive layouts.

**Phase 6 — Testing and deployment**
- Test all workflows.
- Verify RLS.
- Verify free-tier compatibility.
- Deploy to Cloudflare Pages.
- Document Supabase setup and deployment.

# 19. STRICT INSTRUCTIONS FOR OPENCODE

Act as a senior full-stack engineer.

Implement the complete Nearo application according to this document.

Do not simplify away the core workflow.

Do not add unnecessary features.

Do not introduce paid APIs, paid services, paid libraries, paid hosting, or billing dependencies.

Do not use Google Maps APIs under any circumstances.

Do not use PostGIS as a requirement.

Do not use a separate backend server.

Do not use mock data as the final implementation.

Do not claim that an integration works until it has been tested.

If credentials are unavailable, build the integration, provide the exact setup instructions, and clearly identify what remains unconfigured.

Follow the free-tier restrictions of Supabase, Cloudflare Pages, and Nominatim.

Use proper TypeScript types, reusable components, validation, error handling, and secure database policies.

Implement each phase completely before moving to the next.

Run the application, test the important workflows, fix errors, and provide a final implementation report.

# 20. DEFINITION OF DONE

Nearo is complete only when:

- Admin can log in.
- Admin can upload an Excel file.
- 50–100 realtor records can be imported and stored in Supabase.
- Realtor records remain available across sessions.
- Admin can edit and manage the directory.
- Operator can paste a Google Maps link containing extractable coordinates.
- Operator can manually enter coordinates when extraction fails.
- Application calculates distances correctly.
- Nearby realtors appear in ascending distance order.
- Search radius works.
- Operator can call a realtor using the native phone link.
- Operator can update availability.
- Availability is saved separately for each shoot.
- Previous shoots can be viewed.
- External map links work.
- The application works without Google Maps API credentials.
- The project can be deployed using free plans.
- No paid API, subscription, or billing dependency exists.

**Final cost target: ₹0 per month, provided all services remain within their free-plan limits and the public geocoding service permits the actual usage.**

---

# FINAL PRODUCT PRINCIPLE

Build a small, reliable internal tool — not an over-engineered SaaS platform.

The core value of Nearo is simple:

**Upload realtors once → Enter client location → Find nearest realtors → Call → Update availability.**

Everything else is secondary.