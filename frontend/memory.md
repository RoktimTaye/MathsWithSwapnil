# Frontend Memory — WordPress Course Seeding & UI Contract

## 1. Course Data Policy
- **Hardcoded test courses are removed.** `subjects` in `src/content/site.ts` is intentionally `[]` until courses are fetched from WordPress.
- **No synthetic/placeholder courses or prices.** When 0 courses are published, `CourseCardGrid` and `AdminDashboard` render clean empty states (`"No courses published yet. Courses added from WordPress will appear here automatically."`).

## 2. WordPress Course Shape (`Subject`)
When courses are added in WordPress and mapped into the frontend (via `coursesApi` / WordPress REST or GraphQL), each course must match `Subject` in `src/content/site.ts` so the existing UI renders identically:
- `slug`: URL slug (`/courses/[slug]`, `/learn/[slug]`)
- `number`: Display index (`"01"`, `"02"`, ...)
- `name`: Course title
- `category`, `tag`, `format` (`"Live & Recorded"`), `isLive`
- `price`, `originalPrice` (INR integers; discount badge calculates automatically)
- `students`, `views`, `order` (used for sort pills: `Newest`, `Oldest`, `Price high`, `Price low`, `Most Viewed`)
- `image`, `alt` (thumbnail rendered in `.shery-course-media`)
- `detail` (`string`), `focus` (`string`), `overview` (`string`)
- `modules` (`readonly string[]`)

## 3. UI Components Powered by WordPress Courses
- **`src/components/CourseCardGrid.tsx`**: Renders `.shery-course-grid` cards with sort pills (`Newest` → `Most Viewed`), price/discount, and student/view counts.
- **`src/app/courses/[slug]/page.tsx`** (`force-dynamic`): Course detail page + `CourseDetailTabs` + `EnrollButton` (Razorpay checkout + `/receipt`).
- **`src/app/learn/[slug]/page.tsx`** & **`src/components/CoursePlayer.tsx`**: Lesson player, PDF notes, quiz, and `CourseChatPanel` messenger.
- **`src/components/LoginPortal.tsx`**: Student workspace listing enrolled WordPress courses.
- **`src/components/AdminDashboard.tsx`** (`/adminswapnil`): Admin overview, course list, and per-course `CourseChatPanel` channels.
- **`src/app/sitemap.ts`**: Dynamically indexes `/courses/[slug]` entries.
