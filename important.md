--------- (สำหรับทำแบบ FullBack BaaS และ Google Apps Script) ---------

อ่านไฟล์ requirement.md อย่างละเอียดถี่ถ้วนจนเข้าใจเนื้อหาทั้งหมด

###-------------------- ต้องเพิ่ม Prompt สำหรับอัปเดตเวอร์ชั่น

Use the following technology stack for this project. Do not replace, downgrade,
or introduce alternative technologies unless explicitly required or approved.

Frontend: React 19.1.x
Language: TypeScript 5.8.x
Build: Vite 7.x
UI: Tailwind CSS 4.x
Routing: React Router 7.x
Validation: Zod 4.x
Form: React Hook Form 7.x
State: Zustand (Optional)
Server State: TanStack Query (Project-Dependent)

Review **all `.tsx` and `.ts` files in the project**,
and **only `.tsx` and `.ts` files**.\*\*\*

The goal is to eliminate **all hardcoded user-facing content
and display values directly embedded in `.tsx` and `.ts` files**.

This requirement **does NOT require or imply an internationalization (i18n)
or multi-language system**. The application may use a **single language**.

There must be **no hardcoded user-facing content, data, text,
or display values embedded directly in any `.tsx` or `.ts` file**,
including but not limited to:

- Hardcoded strings
- Hardcoded user-facing text
- Hardcoded JSX text nodes
- Unwrapped JSX text
- Hardcoded text inside `<span>`, `<div>`, `<p>`,
  `<label>`, `<button>`, headings, cards, tables, modals,
  dialogs, badges, tooltips, placeholders, and other JSX elements
- Hardcoded default initial state values
- Hardcoded fallback values
- Hardcoded labels and descriptions
- Hardcoded status text
- Hardcoded messages and notifications
- Hardcoded validation, error, success, warning,
  and confirmation messages intended for users
- Hardcoded dialog, toast, alert, and placeholder content
- Hardcoded prefixes and suffixes
- Hardcoded units
- Hardcoded currency symbols
- Hardcoded display literals
- Hardcoded presentation values
- Hardcoded business-display values
- Hardcoded user-facing content inside arrays, objects,
  constants, configuration objects, utility functions,
  services, validation logic, and business logic

**Pay special attention to `<span>` elements and other JSX elements.**

Do not assume that short text, labels, units, symbols,
or single words are acceptable. Every directly embedded
user-facing content or display value must be detected and externalized.

All reusable user-facing content and display constants must be **externalized
into the appropriate existing constants, configuration, content,
or data modules** according to the project's architecture.

Use centralized constants or configuration instead of embedding
user-facing literals directly in `.tsx` or `.ts` files.

Do not introduce an i18n system, translation files, language switchers,
locale files, or multi-language infrastructure unless they already exist
as an explicit project requirement.

Do not replace hardcoded values with unnecessary abstractions
when the value is genuinely component-specific, technical,
internal, and not user-facing.

However, **all user-facing content and display values must be externalized**.

Do not use hardcoded fallback text or inline literals
as substitutes for externalized values.

Thoroughly inspect **every `.tsx` and `.ts` file**, including:

- Conditional rendering
- Nested components
- JSX attributes
- Arrays
- Objects
- Constants
- Configuration
- Content/data modules
- Utility functions
- Helper functions
- Services
- Validation logic
- Business logic
- State-related logic
- Data-mapping logic
- Formatting functions
- Enums
- Default values
- Initial state
- Fallback expressions
- Error handling
- Conditional logic
- Function return values
- Template literals
- String interpolation
- Dynamically generated content

Do not inspect only obvious standalone strings.
Also detect user-facing content constructed through concatenation,
interpolation, prefixes, suffixes, units, formatting,
conditional expressions, and dynamically generated values.

### Technical and Internal Values

Do **not** indiscriminately eliminate every literal value
from `.tsx` or `.ts` files.

Technical, internal, and implementation-specific values may remain
directly in the code when they are genuinely **not user-facing
and not used for business display**, including but not limited to:

- Internal identifiers
- Type definitions
- Type-only values
- Internal enum values used purely for application logic
- Database field names
- API field names
- API identifiers
- Route identifiers
- Internal keys
- CSS class names
- Component identifiers
- Technical configuration values
- Library/framework-specific values
- Internal control flags
- Internal comparison values
- Technical thresholds required by implementation
- Internal calculation values
- Algorithm parameters
- Non-user-facing defaults
- Non-user-facing fallback values
- Other implementation-specific values with no user-facing
  or business-display purpose

These values must **not** be externalized unnecessarily.

The objective is **not to eliminate every literal value from TypeScript**.

The objective is to ensure that **all user-facing content, reusable display content,
and business-display values are externalized**, while legitimate technical
and internal implementation values remain where appropriate.

### Externalization Requirements

When hardcoded user-facing content or display values are found:

1. Reuse an appropriate existing constants, configuration, content,
   or data module when available.
2. If no appropriate module exists, create or extend one according to
   the project's existing architecture.
3. Replace the hardcoded content with a reference to the externalized value.
4. Preserve existing functionality and behavior.
5. Do not introduce unnecessary abstractions.
6. Do not introduce i18n or multi-language infrastructure solely for this requirement.
7. Do not move hardcoded values to another file merely to hide them from the review.
8. Do not use another hardcoded value as a workaround.

### Final Verification

The final result must contain:

- **No directly embedded hardcoded user-facing content
  or display values in any `.tsx` or `.ts` file**
- No hardcoded JSX text or display content
- No hardcoded user-facing labels, descriptions, status text,
  messages, notifications, validation messages, or error messages
- No hardcoded user-facing prefixes, suffixes, units,
  currency symbols, or display literals
- No hardcoded user-facing fallback text
- No hardcoded user-facing content hidden inside arrays, objects,
  constants, utilities, services, validation logic, or business logic
- No unnecessary i18n or multi-language infrastructure

The application may remain **single-language**.

This requirement is strictly about **eliminating hardcoded user-facing content
and display values from `.tsx` and `.ts` files**, while preserving legitimate
technical, internal, and implementation-specific values.

Do not miss anything. Review every `.tsx` and `.ts` file thoroughly,
detect and fix all hardcoded user-facing content and display values.
Do not just report them. Re-scan all `.tsx` and `.ts` files after changes
and ensure nothing is left behind.\*\*

Review scope is limited strictly to `.tsx` and `.ts` files.
Do not review, modify, or require changes to any other file types.\*\*

The folder and file structure within `src`
must match the structure specified below exactly.
Do not add, delete, move, rename, or otherwise modify the structure.
**(If Required) = Do Not Create Unless Explicitly Requested.\***

The `constants/` directory contains shared system constants
and must not include `setting.json` / `settings.json`,
as it should be stored in the Seed Data instead.
(Use settings.json, not setting.json)

├── src/ # Front-end Application
│ │
│ ├── assets/ # Source Assets Imported by Application (If Required)
│ │ ├── images/ # Application Images (If Required)
│ │ ├── icons/ # Application Icons (If Required)
│ │ ├── fonts/ # Application Fonts (If Required)
│ │ └── ... # Additional Source Assets (If Required)
│ │
│ ├── components/ # Shared React Components
│ │ ├── ui/ # Basic Reusable UI Components (If Required)
│ │ ├── layout/ # Application Layout Components (If Required)
│ │ ├── forms/ # Reusable Form Components (If Required)
│ │ ├── dialogs/ # Modal / Dialog Components (If Required)
│ │ ├── tables/ # Table / Data Grid Components (If Required)
│ │ ├── navigation/ # Navigation Components (If Required)
│ │ ├── feedback/ # User Feedback & Application State Components (If Required)
│ │ │ ├── Alert.tsx # Alert Component (If Required)
│ │ │ ├── Toast.tsx # Toast Component (If Required)
│ │ │ ├── LoadingState.tsx # Loading State Component (If Required)
│ │ │ ├── EmptyState.tsx # Empty State Component (If Required)
│ │ │ ├── ErrorBoundary.tsx # Error Boundary Component (If Required)
│ │ │ └── ... # Additional Feedback Components (If Required)
│ │ ├── common/ # Generic Shared Components (If Required)
│ │ └── ... # Additional Component Categories (If Required)
│ │
│ ├── features/ # Feature-Based Application Modules (If Required)
│ │ ├── [feature-name]/ # Feature Module
│ │ │ ├── components/ # Components (If Required)
│ │ │ ├── hooks/ # Hooks (If Required)
│ │ │ ├── services/ # API / Service Logic (If Required)
│ │ │ ├── queries/ # TanStack Query Definitions (If Required)
│ │ │ ├── mutations/ # TanStack Mutation Definitions (If Required)
│ │ │ ├── stores/ # Zustand State (If Required)
│ │ │ ├── types/ # Types (If Required)
│ │ │ ├── validations/ # Zod Schemas (If Required)
│ │ │ ├── utils/ # Utilities (If Required)
│ │ │ ├── constants/ # Constants (If Required)
│ │ │ └── index.ts # Public API (If Required)
│ │ └── ... # Additional Feature Modules (If Required)
│ │
│ ├── pages/ # Application Pages / Route Views
│ │ └── ... # Page Modules
│ │
│ ├── routes/ # React Router Application Routing (Required)
│ │ ├── index.ts # Main Route Configuration
│ │ │
│ │ ├── protected/ # Authentication-Protected Routes (If Required)
│ │ ├── public/ # Public Routes (If Required)
│ │ ├── guards/ # Route Guards / Access Control (If Required)
│ │ └── ... # Additional Routing Modules (If Required)
│ │
│ ├── services/ # Shared API / Server-State Services (If Required)
│ │ ├── apiClient.ts # Shared Axios API Client
│ │ ├── interceptors.ts # Axios Interceptors (If Required)
│ │ ├── queries/ # Shared TanStack Query Definitions (If Required)
│ │ │ ├── [feature].queries.ts # Shared Feature Query Definitions
│ │ │ └── ... # Additional Query Modules (If Required)
│ │ ├── mutations/ # Shared TanStack Mutation Definitions (If Required)
│ │ │ ├── [feature].mutations.ts # Shared Feature Mutation Definitions
│ │ │ └── ... # Additional Mutation Modules (If Required)
│ │ └── ... # Additional Shared Service Modules (If Required)
│ │
│ ├── stores/ # Client-Side State Management (If Required)
│ │ ├── app.store.ts # Application State (If Required)
│ │ ├── auth.store.ts # Authentication UI / Session State (If Required)
│ │ ├── ui.store.ts # UI State (If Required)
│ │ └── ... # Additional Stores (If Required)
│ │
│ ├── hooks/ # Shared React Hooks (If Required)
│ │ ├── useDebounce.ts # Debounce Hook (If Required)
│ │ ├── useMediaQuery.ts # Responsive Media Query Hook (If Required)
│ │ ├── useLocalStorage.ts # Local Storage Hook (If Required)
│ │ ├── useSessionStorage.ts # Session Storage Hook (If Required)
│ │ ├── useClickOutside.ts # Outside Click Detection Hook (If Required)
│ │ ├── useKeyboardShortcut.ts # Keyboard Shortcut Hook (If Required)
│ │ └── ... # Additional Shared Hooks (If Required)
│ │
│ ├── storage/ # Browser Storage Abstraction (If Required)
│ │ ├── cookies/ # Cookie Abstraction (If Required)
│ │ │ ├── cookie.service.ts # Cookie Operations
│ │ │ ├── cookie.types.ts # Cookie Types
│ │ │ └── ... # Additional Cookie Modules (If Required)
│ │ ├── localStorage/ # LocalStorage Abstraction (If Required)
│ │ │ ├── localStorage.service.ts # LocalStorage Operations
│ │ │ ├── localStorage.types.ts # LocalStorage Types
│ │ │ └── ... # Additional LocalStorage Modules (If Required)
│ │ ├── sessionStorage/ # SessionStorage Abstraction (If Required)
│ │ │ ├── sessionStorage.service.ts # SessionStorage Operations
│ │ │ ├── sessionStorage.types.ts # SessionStorage Types
│ │ │ └── ... # Additional SessionStorage Modules (If Required)
│ │ ├── indexedDB/ # IndexedDB Abstraction (If Required)
│ │ │ ├── indexedDB.client.ts # IndexedDB Client / Connection
│ │ │ ├── indexedDB.service.ts # IndexedDB Operations
│ │ │ ├── indexedDB.schema.ts # IndexedDB Schema
│ │ │ ├── indexedDB.types.ts # IndexedDB Types
│ │ │ └── ... # Additional IndexedDB Modules (If Required)
│ │ └── index.ts # Storage Public API (If Required)
│ │
│ ├── validations/ # Shared Client Validation
│ │ ├── common/ # Common Zod Schemas (If Required)
│ │ ├── forms/ # Form Validation Schemas (If Required)
│ │ ├── api/ # API Response / Request Validation (If Required)
│ │ └── ... # Additional Validation Schemas (If Required)
│ │
│ ├── constants/ # Shared System Constants (If Required)
│ │ ├── routes.ts # Route Constants (If Required)
│ │ ├── api.ts # API Configuration / Endpoint Constants (If Required)
│ │ ├── storage.ts # Non-Sensitive Storage Keys (If Required)
│ │ ├── ui.json # Shared System Constants
│ │ ├── index.ts # Centralized Constant Exports
│ │ └── ... # Additional Constants (If Required)
│ │
│ ├── types/ # Shared Client TypeScript Types (If Required)
│ │ ├── api.types.ts # API Types (If Required)
│ │ ├── common.types.ts # Common Types (If Required)
│ │ └── ... # Additional Types (If Required)
│ │
│ ├── security/ # Client-Side Security Concerns (If Required)
│ │ ├── csrf/ # CSRF Handling (If Required)
│ │ ├── xss/ # Safe Rendering / XSS Prevention (If Required)
│ │ ├── openRedirect/ # Open Redirect Protection (If Required)
│ │ ├── clickjacking/ # Client-Side Embedding Protection (If Required)
│ │ └── ... # Additional Client Security Modules (If Required)
│ │
│ ├── performance/ # Client Performance Optimization (If Required)
│ │ ├── lazy/ # Lazy Loading (If Required)
│ │ ├── codeSplitting/ # Code Splitting (If Required)
│ │ ├── images/ # Image Optimization (If Required)
│ │ ├── caching/ # Client Caching Strategy (If Required)
│ │ └── ... # Additional Performance Modules (If Required)
│ │
│ ├── i18n/ # Internationalization (If Required)
│ │ ├── config/ # i18n Configuration (If Required)
│ │ ├── locales/ # Translation Resources (If Required)
│ │ ├── hooks/ # i18n Hooks (If Required)
│ │ ├── utils/ # i18n Utilities (If Required)
│ │ ├── types/ # i18n Types (If Required)
│ │ └── ... # Additional i18n Modules (If Required)
│ │
│ ├── seed/ # All Seed Data for Initial / Development Data
│ │ └── images.json # Image URLs and Image References (If Required)
│ │ ├── images/ # Images Folder (If Required)
│ │ └── ... # Each Dataset Must Be Stored in a Separate .json File  
│ │
│ ├── utils/ # Shared Client Utilities (If Required)
│ │ └── ... # Additional Utility Modules (If Required)
│ │
│ │
│ ├── App.tsx # Root React Application Component
│ ├── main.tsx # React Application Entry Point
│ └── index.css # Global Styles / Tailwind Entry
│
│
├── .env.local # Local Environment Variables (Application & BaaS Configuration)
├── .gitignore # Git Ignore Rules
│
├── index.html # Application Entry Point
├── metadata.json # Application Metadata (If Required)
│
├── package.json # Dependencies & Scripts
│
├── tsconfig.json # TypeScript Configuration
├── tsconfig.app.json # Application TypeScript Configuration (If Required)
├── tsconfig.node.json # Node/Vite TypeScript Configuration (If Required)
│
└── vite.config.ts # Vite Configuration

\*Install and configure React Router, including the complete Pages & Routes structure.

\*Do not hardcode business or display image paths or URLs in .tsx or .ts files.

\*Hardcoded Values:\*\* Technical, internal, and implementation-specific values
may be hardcoded directly in the source code only when they are non-user-facing,
non-configurable, have no business or domain meaning, and are not expected
to vary between environments. This includes internal developer diagnostics,
system assertions, invariant checks, implementation-specific error messages,
and other purely internal implementation details. All user-facing, configurable,
environment-specific, business, domain, security-sensitive, or operational values
must be externalized into the appropriate configuration, constants,
environment variables, or data sources.

\*Seed Data must comprehensively cover every aspect and every part of the system.
All required data across all modules, features, entities, relationships,
configurations, and system components MUST be included, with nothing essential omitted.

"ui.json" must contain 100% immutable, system-defined values and system messages.
These values represent the software itself and must not be changed by users
or administrators after deployment. The system/application name
must be defined only in ui.json as it is an immutable system value,
and must not be duplicated, redefined, or stored in settings.json or any Seed Data.

"settings.json" / "setting.json" and Seed Data must contain values that are distinct
from those defined in ui.json. settings.json should contain only configurable,
organization-specific, or installation-specific values, while Seed Data should contain
only business/domain data required to initialize the application.
Neither may duplicate or semantically overlap with any value defined in\*\* ui.json.
Every value must have exactly one source of truth. (Use settings.json, not setting.json)

All business or display-related image URLs and image references
must be stored exclusively in src/seed/images.json.
They must not be defined, duplicated, stored,
or hardcoded in any .tsx, .ts, or other .json files.

Static system assets, including logos, favicons, branding assets,
and other system assets, are excluded from this requirement
and must remain in their appropriate static asset locations,
such as /src/assets or /public.

All configurable features and elements provided by the system
must be manageable through the UI without requiring source code changes.
The evaluation should be based on the system’s actual functionality and structure,
and should cover any elements that the system provides for users
or administrators to configure or change.
(Must fully cover all items specified in settings.json.)

The UI must contain only essential and necessary text required
by the system’s functionality, user experience, accessibility, navigation,
or applicable standards. Do not add any unnecessary, redundant, decorative,
repetitive, explanatory, or placeholder text. Every visible text element
must have a clear and justifiable purpose within the system.

Public Pages are available only to unauthenticated users.
After login, the system must show a role-specific Main Page, menus,
functions, and content based on each role’s defined responsibilities,
permissions, workflows, and access scope.

No role, including System Administrator, has automatic full access
or may perform another role’s responsibilities unless explicitly authorized.
If only one Public Page exists, no separate “Home/Main Page” menu is required.

Menus must be role-specific and unique,
and must not be duplicated
across User roles or the Public Page.

Remove the "Test Role Switch" button from the header
because there is already a logo, system name, and many menu items
in the header, making it too long and visually unattractive.

"Please eliminate UI redundancies and duplicate actions across the layout.
Currently, the user profile and logout action appear in both the bottom-left sidebar
and the top-right header. Keep it strictly in the bottom-left sidebar footer
as the single source of interaction, and clean up the header
to reduce visual clutter and cognitive load."

Create or update the project name in the relevant files, such as `package.json`.

Ensure that `system.name`, `index.html`, and `metadata.json`
exactly match the specified system name in the prompt.
Do not include `appShortName`, `appTagline`, `appSubtitle`,
`shortName`, or `portalTagline` in `metadata.json`.
Do not include `description` in `metadata.json`.

The system must not use the term “Portal” in any language.

\*Review and improve the Layout & Typography throughout the entire system
to prevent text from overflowing, being cut off, truncated, or obscured.

Remove unnecessary text from the UI.

\*If there is any text displayed below the system name,
it should be sourced from setting.json ("systemOwner").

\*Determine the viewport strategy
(Desktop-only vs. Responsive)
based on `requirement.md`,
system standards,
and the actual usage context of the application.

\*\*\*Set package.json / package-lock.json→ name based on the actual system name specified
in the project requirements, not the folder name, workspace name, or repository name.

Configure .env.local following Vite Best Practices with meaningful
VITE_APP_ENV, VITE_STORAGE_PREFIX, and VITE_API_BASE_URL variables
with comments, add TypeScript ImportMetaEnv type definitions,
and sync the storage constants accordingly.

(never place seed or mockup images in `public/` or `src/assets/`, as those directories
are reserved for permanent application assets rather than mockup seed data).

Set the default password for all seeded user accounts across every role to "123456"
in plaintext (do NOT hash passwords in seed data).

Start the application unauthenticated on the Login page
(or the Public entry route if explicitly defined in requirement.md)
with no auto-login or pre-populated session.
Proactively prevent localStorage staleness, credential format/hashing mismatches,
or overwritten user records from the start (e.g., by versioning
or reconciling cached state with the current seed data) so that logging in
with seeded accounts and plaintext password "123456" works 100% reliably.

While in seed mode, all active seeded accounts
across every role must use local authentication only
against the plaintext password "123456" (without hashing)
and must NOT trigger any first-time password reset flow
or two-factor authentication (2FA) flow
(even if requirement.md specifies them), routing directly
to the main app after manual login. Never expose seeded credentials,
quick-fill buttons, or simulated OAuth/2FA options on the Login UI.

Defer the first-time password reset flow, two-factor authentication (2FA),
and any external OAuth providers (e.g., Google, Facebook)
— if specified in requirement.md —
until seed data is removed or when integrating real Supabase.
Keep clear architectural readiness and explicit deferred/TODO markers
so these features are automatically remembered and implemented
during the real Supabase integration phase rather than built
or simulated during seed mode.

###--------------------

Is there anything else
that hasn’t been done according to the prompt?
If so, take care of it now.

\*แสดงผลลัพธ์เป็นภาษาไทย

###--------------------

\*Duplicate files or folders must be prevented
and avoided throughout the entire project,
both in the Root and within all subfolders.
Every file and folder must have a genuine purpose,
be actively used, or be necessary for the project.
Files or folders with overlapping or redundant responsibilities
must not be created unnecessarily. When an existing file
or folder can be reused or shared,
it must be used instead of creating a new one.
The entire project structure must follow Best Practices
and apply the Separation of Concerns principle appropriately.

###--------------------

Please conduct a thorough inspection of every file and section in the project
to identify everything that should be adjusted so that the application
is well-suited for Thailand—including, where applicable based on `requirement.md`
and the system's domain:

- `metadata.json` (if present) and the `<title>`
  / `lang="th"` attributes in `index.html`
- System constants (`src/constants/ui.json`)
  and settings (`settings.json`), if present
- `src/seed/` datasets (and backend/database seed scripts,
  if present—without introducing mock/demo data into production UI)
- Date/time and timezone handling (`Asia/Bangkok`,
  storing/transmitting standard ISO/Gregorian dates in APIs
  and schemas while converting to Buddhist Era (พ.ศ.) strictly for display and export)
- Thai validation rules (e.g., National ID, Thai phone numbers,
  postal codes, tax ID—integrated with Zod only for fields that exist in the system)
- Number, currency (`THB` / `฿`), and phone formatting
  (only where monetary or phone data exists)
- Excel/PDF export support (e.g., UTF-8 BOM for CSV/Excel
  and Thai font support for PDF—only where export features exist
  or are required by `requirement.md`)

Do not invent or add unnecessary features (such as currency fields, phone formatting,
or export buttons) if the system does not require them.

Do not stop at listing recommendations or wait
for confirmation—automatically implement all necessary changes directly
in the codebase while preserving existing architecture, rules, and functionality.
After applying all changes, run type-checking and a production build to verify
zero errors, then provide a detailed summary in Thai of all changes made
along with clear explanations and reasoning for each item.

\*แสดงผลลัพธ์เป็นภาษาไทย

###--------------------

\*Ensure all required components are included and fully implemented
100% compliant with requirement.md.

\*Ensure all required pages are included and fully implemented
100% compliant with requirement.md.

- Audit every navigation menu item, sidebar link, and route across all roles
  (Public and every authenticated role) to verify 1-to-1 route-to-content uniqueness:
  no two distinct menu items or routes may render the exact same page component,
  shared fallback branch, or identical UI content.
- Ensure the page header / active title dynamically reflects the currently active
  menu item or route rather than displaying a static title across different pages.
- Ensure zero unintended fall-throughs in `src/routes/index.ts` or multi-section
  page components (`if`/`switch`/default `return` blocks), and verify no menu route
  renders a blank or empty container.

\*Ensure all required constants are included and fully implemented
100% compliant with requirement.md.

\*Ensure all required seed data are fully implemented
100% compliant with requirement.md.

\*Ensure all required features are included and fully implemented
100% compliant with requirement.md.

First, inspect the entire project codebase and `requirement.md` to inventory
every relevant file, module, component, page, route, navigation menu, constant,
seed dataset, and requirement so nothing is skipped, grouped superficially,
or left for a follow-up pass.

For each "Ensure" requirement listed above, individually and systematically audit
the entire project codebase against `requirement.md`, verify that every required item
is present, complete, correctly implemented, distinct per menu/route, and fully functional,
and implement or fix anything missing, incomplete, duplicated, or incorrect before
proceeding to the next requirement. Do not skip any files, modules, components, pages,
routes, configurations, or dependencies relevant to each requirement.

Only implement changes that are genuinely required to achieve 100% compliance
with `requirement.md`, system standards, and industry best practices.
If an audited area is already complete and compliant, do not invent unnecessary
micro-tweaks or cosmetic changes when this prompt is re-run.

At the end, separate the final output strictly into:

1. Actionable Fixes Implemented (organized by each "Ensure" requirement—or state
   "None — all checks passed" if zero gaps remain)
2. Optional Improvement Notes (strictly within the scope of `requirement.md`;
   report-only, do not implement unless explicitly requested).

\*แสดงผลลัพธ์เป็นภาษาไทย

###--------------------

Re-scan **all `.tsx` and `.ts` files** thoroughly.
Do not miss or overlook anything.
Detect and fix ALL remaining hardcoded user-facing content
and display values (excluding legitimate technical/internal identifiers,
CSS classes, route keys, and type definitions). Do not just report them.
Verify that nothing remains before finishing.

Re-scan all `.tsx` and `.ts` files thoroughly and verify all images,
image URLs, image paths, thumbnails, avatars, banners, and other business
or display image references. Do not miss or overlook anything.
Detect and fix ALL remaining hardcoded or incorrectly externalized image references.
Verify that all applicable business/display image files and image URLs are properly
externalized under `src/seed/` as separate `.json` datasets
(where `src/seed/` is used per `requirement.md`), while logos, favicons,
branding assets, and other static system assets remain in their appropriate locations.
Do not just report issues. Verify that nothing remains before finishing.
\*\*\* Only skip this step after verifying that no applicable image references,
image files, image URLs, thumbnails, avatars, banners, or other display-image
references exist anywhere in the `.tsx`/`.ts` files.

"Generate (then remove the generation script) a complete set of favicon
and app icons in /public based on the system's domain and visual identity
defined in `requirement.md` (or the attached image / description, if provided):
favicon.svg
favicon.ico (multi-resolution 16x16, 32x32, 48x48)
favicon-16x16.png, favicon-32x32.png
apple-touch-icon.png (180x180)
favicon-192.png, favicon-512.png
Then update <head> in index.html with all necessary <link rel="icon"> tags."

Additionally, update the application's UI components
(such as Navbar, Header, Footer, and Login page, where applicable)
to display the newly generated logo from /public/favicon.svg
instead of generic placeholder icons, ensuring the visual branding
across the website matches the icons in /public.

"No scale animations on active/click, fixed widths on dynamic labels,
and identical font-weights across hover/active states."

Modify `src/stores/auth.store.ts` to use a Global State (e.g., Zustand)
or Pub/Sub Pattern instead of maintaining
separate local `useState` instances in each component.
This should ensure that when `login()` or `logout()` (and session updates) are called,
the webpage automatically re-renders and updates the user state across the Navbar,
Sidebar, and other relevant components in real time, without requiring a page refresh.

If an image reference is a URL, verify that it is valid,
accessible, and actually loads the intended image.
Also verify all local image paths resolve to existing files.

###--------------------

## Additional Requirements: Icon, SVG, Asset, and Display Value Externalization

Follow these requirements in addition to all existing project requirements.
Preserve the specified technology stack, architecture, functionality,
and folder structure.

### 1. Icon and SVG Management

- Review all `.tsx` and `.ts` files to identify inline SVG markup,
  duplicated icon implementations, hardcoded icon definitions,
  and icon-related display configuration.
- Prefer an existing icon library already installed in the project.
  If no suitable library exists, use standalone SVG assets
  or another appropriate solution compatible with the existing technology stack.
  Do not introduce alternative technologies or unnecessary dependencies
  without explicit approval.
- Centralize reusable icon definitions and mappings
  in an appropriate shared component or configuration module.
- Extract custom, reusable, or sufficiently complex SVG graphics
  into standalone files under the appropriate existing asset directory,
  such as `src/assets/` or `src/assets/icons/`.
- Keep system logos, favicons, and other static system branding assets
  in their appropriate asset locations.
- Avoid duplicating SVG markup across components. Preserve accessibility,
  visual appearance, sizing, styling, and existing functionality when refactoring icons.
- Do not create separate files for every trivial icon
  when a shared icon library provides a simpler and more maintainable solution.
- Do not externalize purely technical SVG implementation details unnecessarily
  when they are component-specific and not reusable.

### 2. Centralized Icon Mapping

- Create or extend a shared icon component or icon registry only
  when appropriate to the existing architecture.
- Define a type-safe mapping between approved icon identifiers
  and their corresponding icon components or assets.
- Reference centralized icon mappings from navigation, buttons,
  tables, cards, dialogs, menus, and other applicable components.
- If icon selection is configurable through the application,
  store the approved icon identifiers in the appropriate configuration
  or data source and resolve them through the centralized mapping.
- Do not store executable JSX, React components,
  or arbitrary SVG markup in JSON configuration.
- Do not permit user-configurable icon identifiers to resolve
  to arbitrary executable content or untrusted SVG markup.
- Preserve existing permissions, role-specific navigation,
  and access-control behavior.

### 3. User-Facing Content and Display Value Externalization

Review every `.tsx` and `.ts` file and externalize all hardcoded user-facing
content and business-display values, including:

- JSX text nodes and text embedded in `<span>`, `<div>`, `<p>`, `<label>`,
  `<button>`, headings, tables, cards, badges, tooltips, dialogs, and modals.
- Navigation labels, button labels, field labels, placeholders,
  descriptions, status text, notifications, validation messages,
  error messages, and confirmation messages.
- Display prefixes, suffixes, units, currency symbols, formatted values,
  and user-facing fallback text.
- User-facing content embedded in arrays, objects, constants,
  enums, configuration objects, helper functions, utilities, services,
  validation logic, state initialization, and business logic.
- User-facing values generated through string concatenation,
  interpolation, conditional expressions, or formatting functions.

Store these values in the appropriate existing constants, configuration,
content, or data modules according to their ownership and purpose.

Do not introduce an internationalization system, translation files,
locale infrastructure, or language switcher solely to satisfy this requirement.
The application may remain single-language.

Do not indiscriminately externalize internal identifiers,
type definitions, CSS classes, API field names, route identifiers,
technical parameters, or other implementation-specific values
that are not user-facing.

### 4. Single Source of Truth

Maintain the existing separation of responsibilities:

- `src/constants/ui.json`: Immutable, system-defined UI values
  and system messages, including the canonical system name.
- Settings configuration, using `settings.json` where required
  by the existing architecture: Configurable, organization-specific,
  or installation-specific values.
- `src/seed/`: Business and domain seed data required to initialize the application
  (where `src/seed/` is used).
- `src/seed/images.json`: The exclusive source for business
  or display-related image URLs and image references (do not place font binaries
  or typography settings here).
- `src/assets/` or other appropriate static asset locations:
  System logos, favicons, branding assets, standalone SVG files, and local font assets.

Do not duplicate or semantically overlap values across these sources.
Do not store the system name in Settings or Seed Data.
Do not store business image URLs or references in `.tsx`, `.ts`,
or other JSON files outside `src/seed/images.json`.

Do not create unnecessary abstraction layers or move values into files
merely to hide them from the source-code review. Every externalized value
must have a clear purpose, appropriate ownership, and a single authoritative source.

### 5. Project Structure and Technology Constraints

- Preserve the required `src/` directory structure and existing file organization.
  Do not add, delete, move, or rename directories or files contrary
  to the project specification.
- Create new files only when required and only in permitted locations.
- Retain React 19.1.x, TypeScript 5.8.x, Vite 7.x, Tailwind CSS 4.x,
  React Router 7.x, Zod 4.x, React Hook Form 7.x, Zustand (Optional),
  and TanStack Query (Project-Dependent).
- Do not downgrade, replace, or introduce alternative technologies
  without explicit approval.
- Preserve existing application behavior, visual design,
  the viewport strategy determined by `requirement.md` (Desktop-only or Responsive),
  accessibility, and role-based authorization.

### 6. Mandatory Verification

After implementing the changes:

1. Re-scan every `.tsx` and `.ts` file in the project, including nested components,
   configuration modules, services, utilities, validation schemas, hooks, stores,
   routes, and seed-data access logic.
2. Identify and eliminate all remaining hardcoded user-facing content
   and business-display values from `.tsx` and `.ts` files.
3. Check for duplicated inline SVG markup, unnecessarily repeated icon definitions,
   hardcoded business image paths or URLs, and inconsistent icon mappings.
4. Verify that externalized values are actually consumed by the application
   and have not merely been moved to unused files.
5. Confirm that immutable system values, configurable settings,
   business seed data, and image references remain separated according to
   their designated sources of truth.
6. Run the existing TypeScript checks, lint scripts, and production build
   where available. Fix any issues introduced by the changes.
7. Confirm that the existing technology stack, project structure,
   role-based access controls, and application functionality remain intact.
8. Perform a final source-code scan after all fixes. Do not report the task
   as complete while any confirmed violations remain.

**Final objective:** Deliver a maintainable application
in which reusable icons and SVG assets are managed appropriately,
all user-facing content and business-display values are externalized
from `.tsx` and `.ts` files, configuration and seed data have clear ownership,
and no unnecessary technologies or architectural complexity are introduced.

###--------------

Analyze the system's `requirement.md`
(and related specification files) first to determine:

- Whether the system has a single Portal or multiple Portals
- Which routes are Public (e.g., landing pages, e-commerce storefronts)
  versus Protected (e.g., customer account, checkout, vendor, admin, internal dashboards)
- The exact roles, permissions, authentication mechanism,
  and post-login routing rules required by the system

_(Note: "Portal" is used here strictly as an architectural concept—do not display
the word "Portal" in any user-facing UI text, titles, or labels.)_

Implement the actual Production Portal structure
based on each system's requirements.

A system may have a single Portal or multiple Portals.
The implementation must reflect the actual Production architecture
without introducing any experimental, temporary, simulated,
demo, or prototype Portal structure.

Portal separation must be handled exclusively
through the actual Production Login and authentication flow.

Do not implement any Role Switcher, Portal Switcher, Portal
Selector, RBAC Switcher, or any in-app mechanism
that allows users to manually switch or select a Portal or Role.

After successful authentication, the user must be routed directly
and automatically to the appropriate Production Portal
based on their actual account, permissions, role, or system configuration.

Production Login

The Login experience must be strictly Production-ready
and completely separated from authenticated application UI.

It must represent the actual Production authentication flow
and must not contain any Demo, Test, Simulation, Mock,
Impersonation, or Development functionality.

Do not include:

- Demo Mode
- Demo Portal
- Demo Account
- Test Account
- Sample Credentials
- “Click to Fill”
- Quick Login
- One-Click Login
- Demo Login
- Testing Shortcut
- Development-only UI
- Mock Login
- Simulation
- Impersonation
- Any temporary or testing authentication component

There must be no sample account quick-fill features
(e.g., “Sample Account for Testing (Click to Fill)”)
or any equivalent feature anywhere on the Login page.

If authentication is implemented as a Modal,
it must be a real Production authentication Modal only
and must not be used as a Demo, Test, Simulation, or Development overlay.

Treat authentication as a strict Production boundary.
Before authentication is completed, do not expose protected navigation,
Portal controls, dashboards, role controls, or other authenticated UI
(only expose Public routes explicitly defined in `requirement.md`, if any).

Production Routing

The final authentication flow must behave as follows:

Login → Production Authentication → Determine Account
/ Permissions / Role / System Configuration → Automatic Production Portal Routing

Users must never be asked to manually select, switch, or change a Portal or Role.

Do not introduce any replacement switcher, temporary selector,
hidden shortcut, or alternative routing mechanism.

Required Removal

Completely remove any existing Role Switcher, Portal Switcher,
and related switching or mock functionality from the application.

Specifically, ensure there are:

- No RoleSwitcher / RoleSwitcherBar / RoleSwitcherModal (or equivalent)
- No RBAC Switcher
- No Portal Switcher / Portal Selector
- No manual Role or Portal selection
- No 1-Click Demo
- No Mock Personas
- No Mock State Management
- No Mock Permissions & Guards
- No Demo Credentials / Test Credentials
- No Mock Authentication

_(Exception: If the project uses `src/seed/` JSON datasets and `SEED_VERSION`
for initial database/storage seeding per `requirement.md`, keep that seed layer
strictly separated from the UI—never expose seeded credentials, quick-fill buttons,
or mock personas in `.tsx`/`.ts` files or on the Login screen.)_

Remove any switcher components from the root entry or router configuration
(e.g., `App.tsx`, router files, layout files)
and remove all related imports, references, state, handlers,
props, routes, dependencies,
and unused code from the entire application.

Search the entire codebase for any remaining Demo, Test,
Simulation, Mock, Impersonation, Role Switching,
or Portal Switching functionality and remove it
when it is not part of the actual Production system.

#Final Requirement

The completed application must behave as a real Production application,
not a demo, prototype, simulator, mock environment, or testing environment.

Only the actual Production Login, authentication,
authorization, routing, and Portal architecture should remain.

Do not display example usernames, passwords, preset accounts,
or instructions that allow users to bypass the normal authentication process.

Audit all `.tsx` and `.ts` files thoroughly across the codebase.
Do not miss or overlook anything.
Detect and remove or replace ALL remaining hardcoded mock/demo data,
sample credentials, fake metrics, and placeholder user-facing display values
with real data/state as defined in `requirement.md`
(keeping legitimate `src/seed/*.json`
datasets intact where used). Do not just report them.
Verify that nothing remains before finishing.

\*Duplicate files or folders must be prevented
and avoided throughout the entire project,
both in the Root and within all subfolders.
Every file and folder must have a genuine purpose,
be actively used, or be necessary for the project.
Files or folders with overlapping or redundant responsibilities
must not be created unnecessarily. When an existing file
or folder can be reused or shared,
it must be used instead of creating a new one.
The entire project structure must follow Best Practices
and apply the Separation of Concerns principle appropriately.

###--------------------

Refactor the project's font and typography setup so that any human developer
(without AI assistance) can easily change the font—either
via a Google Fonts URL or by dropping local `.woff2` font files
into `src/assets/fonts/`—from a single central configuration with clear,
step-by-step comments.

Requirements:

1. Centralize font configuration in `src/index.css` using Tailwind CSS 4
   `@theme { --font-sans: ...; }` and base `html, body { font-family: var(--font-sans); }`.
2. Add clear, human-readable step-by-step comments
   at the top of `src/index.css` explaining both methods:
   - Method 1 (URL / Google Fonts): How to change the font URL
     in `index.html` (loading only the weights actually
     used, e.g., 400, 500, 600, 700, with `&display=swap`)
     and update the font name on the single `--font-sans` line in `src/index.css`.
   - Method 2 (Local Font Files in `src/assets/fonts/`):
     How to drop `.woff2` files into `src/assets/fonts/`
     (for weights 400, 500, 600, 700), uncomment the pre-written
     `@font-face` template blocks in `src/index.css` (with `font-display: swap`),
     update the single `--font-sans` line, and optionally remove the `<link>` tag
     from `index.html` for full offline support.
3. Include ready-to-uncomment `@font-face` template blocks
   (for weights 400, 500, 600, 700) directly in `src/index.css`
   pointing to `./assets/fonts/...woff2`.
4. Eliminate all hardcoded `font-family` names and font `<link>` tags
   from `.ts` and `.tsx` files. Any print or PDF export utility
   (such as `src/utils/export.ts`) must dynamically inherit `
getComputedStyle(document.body).fontFamily` and copy active `<link rel="stylesheet">`
   and `CSSFontFaceRule` definitions from the page
   so humans never need to edit TypeScript files when changing fonts.
5. Do not embed base64 font binaries inside `.ts`, `.tsx`,
   or `.json` files, preserve the existing project structure,
   and verify `npm run build` (`tsc -b && vite build`) passes with zero errors.

###--------------------

Optimize bundle performance and code maintainability by applying
Bundle Code Splitting and Modular Architecture best practices:
first establish a baseline by running a production build
and reviewing every source file in the project; implement route-level
and on-demand feature-level code splitting with React.lazy,
Suspense loading fallbacks, and Error Boundary protection;
dynamically import heavy, conditionally used dependencies
(such as export, charting, or document-processing libraries)
only when triggered; configure clean bundler chunk separation
(e.g., manualChunks for stable vendor groups)
while avoiding circular chunk dependencies or over-splitting tiny chunks;
eliminate unnecessary barrel-file re-exports
that hinder tree-shaking in favor of direct imports;
refactor overly complex or mixed-concern modules into focused,
single-responsibility components, hooks, services,
and utilities—extracting genuinely reusable logic
without over-fragmenting into trivial micro-files—while preserving
all existing behavior, types, and UI consistency; finally,
run TypeScript type-checking and a production build to verify zero errors,
proper chunk separation, and measurable bundle-size improvements,
and provide an accurate summary report comparing before-and-after bundle metrics
alongside every file modified, added, or removed and the specific changes made.

\*แสดงผลลัพธ์เป็นภาษาไทย

###--------------------

Expand and enrich every single `.json` seed dataset in `src/seed/` with realistic,
domain-appropriate data at production scale—simulating **3 full continuous months
(90 days)** of active, day-to-day production usage rather than a minimal prototype,
while keeping total JSON payload compact enough to stay comfortably within browser
`localStorage` limits (~5 MB). Populate realistic, balanced quantities **per entity
category**:

- **Master & Directory Entities** (e.g., users across every role and status,
  categories, catalog items, profiles, locations): populate **dozens to 100+
  distinct records per entity** so every role, status, tier, and category is richly
  represented (e.g., 25–60+ user accounts across all roles and statuses, 40–100+
  primary catalog/entity records).
- **Core Transactional & Operational Entities** (e.g., orders, bookings, tickets,
  requests, submissions, payments, schedules): populate **150–400+ records per
  primary transactional entity** (scaled up to ~1,000+ only if lightweight),
  distributed realistically across all 90 days (reflecting weekday/weekend patterns,
  business hours, peak days, and steady operational continuity rather than clustering
  on a few dates).
- **High-Frequency Trails & Engagement Entities** (e.g., audit logs, status
  histories, activity feeds, comments, remarks, notifications): populate
  **250–600+ records** that naturally mirror the full lifecycle of the
  transactions above.

Ensure every record has natural-sounding, varied, domain-authentic text (titles,
descriptions, remarks, rejection/cancellation reasons, and internal notes) instead
of repetitive templates or placeholders. Enforce strict **referential and
mathematical integrity** across all datasets: every foreign key must resolve to a
real seeded ID, all financial/quantity totals must calculate accurately, all state
machines/statuses (including edge cases like pending, cancelled, rejected, overdue,
archived, and completed) must be represented in realistic proportions, and all
timestamps must be chronologically consistent (`createdAt <= updatedAt <= completedAt`).

Only if `requirement.md` explicitly involves user avatars, profile photos,
thumbnails, banners, gallery items, or uploaded evidence and document attachments
(if the system does not use business/display images, do not invent unnecessary
image datasets): do NOT generate images using AI and do NOT reuse a small set of
images repeatedly across primary records. Instead, source **distinct, real,
high-resolution, verified photographs per active visual category** via web/stock
image search or direct download from verified public sources (never using generic
placeholder SVGs)—e.g., **15–30+ unique verified images per active category**
(avatars/portraits, item/content photos, landscape banners/covers, and document
or evidence attachments, matching the actual seeded items). Organize these
references cleanly in `src/seed/images.json` by image type/category. If saving
downloaded seed image files locally, store them exclusively inside
`src/seed/images/` (never place seed or mockup images in `public/` or
`src/assets/`). Keep all business image references exclusively in
`src/seed/images.json` and verify that every image URL or Vite-resolved asset
import matches its container orientation, loads cleanly (HTTP 200) without
watermarks, and is never duplicated across distinct users or primary items.

Maintain each dataset in its own separate `.json` file under `src/seed/` without
duplicating immutable UI text from `src/constants/ui.json` or configurable
installation values from `settings.json`. Keep all seeded user accounts across every
role at plaintext password `"123456"` with `mustChangePassword` set to `false`
strictly for the local seed testing phase.

Additionally, implement a `SEED_VERSION` check in the storage/store initialization
layer stored under its own dedicated lightweight key (`${STORAGE_PREFIX}seed_version`)
separate from domain state (`${STORAGE_PREFIX}app_state` or domain-specific seed
keys) and auth session (`${STORAGE_PREFIX}auth_state`), so that whenever
`storedVersion !== SEED_VERSION` (an actual seed version update), stale domain/seed
data from older seed versions is automatically cleared (scoped strictly to
domain/seed keys under this application's `VITE_STORAGE_PREFIX`—**NEVER** iterate
blindly over `Object.values(STORAGE_KEYS)` and **NEVER** delete
`${STORAGE_PREFIX}auth_state`) and atomically re-seeded on page load without
requiring manual browser storage clearing. Write `${STORAGE_PREFIX}seed_version`
independently **first** (before writing any domain/seed data), and handle
`QuotaExceededError` (e.g., on a shared `localhost` origin) safely by wrapping each
domain/seed write in its own `try/catch`: **NEVER** clear `${STORAGE_PREFIX}auth_state`
or `${STORAGE_PREFIX}seed_version` when writing domain/seed keys fails due to
storage quota—instead, remove only any stale/partial domain keys from `localStorage`
and fall back gracefully to `sessionStorage` for both domain/app state and
`auth_state` (with `auth.store` reading and writing `auth_state` via `localStorage`
with `sessionStorage` fallback, and in-memory `src/seed/*.json` if both storages
fail) so refreshing the page (`F5`) never logs the user out or wipes in-session
edits. Run the `SEED_VERSION` reconciliation synchronously at the application entry
point (`src/main.tsx`) **before** rendering `<App />` or initializing any Zustand
store (and before each store's `create()` call), and initialize every domain
store's storage fallback directly from `src/seed/*.json` (never `[]`) so store
state is never empty regardless of ES module import order or `QuotaExceededError`.

Verify that all updated seed files pass strict data-integrity checks (valid JSON,
zero broken foreign keys, chronological consistency, and verified image links),
conform to all TypeScript types, and pass the production build cleanly. After
implementation, inspect the actual `src/seed/` user file and display the exact test
usernames, emails, roles, statuses, and passwords that match the live system in
the chat.

Every .json file must be formatted cleanly in multi-line vertical layout
(indent: 2), never as a single-line or minified JSON string.
