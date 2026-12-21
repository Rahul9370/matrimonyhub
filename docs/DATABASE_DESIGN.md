# MatrimonyHub — Database Design

## 1. Design Principles

- **Normalized Relational Schema (3NF)** using Django ORM with UUID primary keys across user-facing and relationship models to mitigate predictable ID enumeration.
- **Strict Referential Integrity** with explicit `on_delete` behaviors, database-level `UniqueConstraint`s, `CheckConstraint`s, and composite indexes on frequent query/filter columns.
- **Privacy & Safety by Design:** No government ID numbers (Aadhaar, PAN, Passport) are collected. Passwords are stored exclusively via Django's PBKDF2/Argon2 password hashers.

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o| MatrimonialProfile : "owns"
    User ||--o| PartnerPreference : "defines"
    User ||--o{ ProfilePhoto : "uploads"
    User ||--o{ Interest : "sends"
    User ||--o{ Interest : "receives"
    User ||--o{ ShortlistedProfile : "shortlists"
    User ||--o{ BlockedProfile : "blocks"
    User ||--o{ ReportedProfile : "reports"
    User ||--o{ Notification : "receives"
    User ||--o{ AuditLog : "triggers"
    User ||--o{ ProfileView : "views"
    MatrimonialProfile ||--o{ ProfilePhoto : "has_photos"
    MatrimonialProfile ||--o{ ProfileView : "viewed_in"
    Conversation ||--o{ Message : "contains"
    User ||--o{ Conversation : "participates_as_user1"
    User ||--o{ Conversation : "participates_as_user2"
    User ||--o{ Message : "sends"
```

---

## 3. Data Models & Constraints

### 3.1 `accounts.User`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUIDField` | PK |
| `email` | `EmailField` | Unique, indexed, normalized lowercase |
| `mobile_number` | `CharField(20)` | Unique, indexed, normalized format |
| `full_name` | `CharField(150)` | Required |
| `date_of_birth` | `DateField` | Required, validated age >= 18 |
| `gender` | `CharField(16)` | `MALE`, `FEMALE`, `OTHER` |
| `profile_for` | `CharField(20)` | `SELF`, `SON`, `DAUGHTER`, `SIBLING`, `OTHER` |
| `role` | `CharField(16)` | `USER` (default), `ADMIN` |
| `account_status` | `CharField(20)` | `ACTIVE`, `SUSPENDED`, `DEACTIVATED` |
| `terms_accepted_at` | `DateTimeField` | Required on registration |
| `deletion_requested_at` | `DateTimeField` | Nullable |
| `is_active` | `BooleanField` | Default `True` |
| `is_staff` | `BooleanField` | Default `False` |
| `created_at` / `updated_at` | `DateTimeField` | Auto timestamps |

### 3.2 `profiles.MatrimonialProfile`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUIDField` | PK |
| `user` | `OneToOneField(User)` | Unique, cascade delete |
| `headline` | `CharField(160)` | Short summary |
| `about_me` | `TextField` | Bio text |
| `marital_status` | `CharField(24)` | `NEVER_MARRIED`, `DIVORCED`, `WIDOWED`, `AWAITING_DIVORCE` |
| `height_cm` | `PositiveSmallIntegerField` | Validated `120..220` |
| `mother_tongue` | `CharField(60)` | Indexed |
| `religion` | `CharField(60)` | Optional, nullable/blank |
| `community` | `CharField(80)` | Optional, nullable/blank |
| `show_community_details` | `BooleanField` | Default `False` (consent-based) |
| `highest_education` | `CharField(80)` | Indexed |
| `education_details` | `CharField(160)` | Degree / field |
| `occupation` | `CharField(80)` | Indexed |
| `employer_name` | `CharField(120)` | Optional |
| `annual_income_range` | `CharField(40)` | Optional, voluntary bracket |
| `city` / `state` / `country` | `CharField(80)` | Indexed (`country`, `state`, `city`) |
| `diet` | `CharField(24)` | `VEGETARIAN`, `EGGETARIAN`, `NON_VEGETARIAN`, `JAIN`, `VEGAN`, `OTHER` |
| `smoking` / `drinking` | `CharField(16)` | `NO`, `OCCASIONALLY`, `YES`, `PREFER_NOT_TO_SAY` |
| `hobbies` | `TextField` | Comma-separated or JSON-safe text |
| `family_type` | `CharField(24)` | `NUCLEAR`, `JOINT`, `OTHER` |
| `father_occupation` / `mother_occupation` | `CharField(100)` | Optional |
| `siblings_count` | `PositiveSmallIntegerField` | Default `0` |
| `family_values` | `CharField(24)` | `TRADITIONAL`, `MODERATE`, `LIBERAL` |
| `family_location` | `CharField(120)` | Optional |
| `horoscope_enabled` | `BooleanField` | Default `False` |
| `rashi` / `nakshatra` / `birth_time` / `birth_place` | `CharField` | Optional, visible only if `horoscope_enabled` |
| `profile_visibility` | `CharField(24)` | `REGISTERED_USERS`, `MATCHES_ONLY`, `HIDDEN` |
| `photo_visibility` | `CharField(24)` | `REGISTERED_USERS`, `ACCEPTED_INTERESTS`, `HIDDEN` |
| `contact_visibility` | `CharField(24)` | `ACCEPTED_INTERESTS` (default), `HIDDEN` |
| `moderation_status` | `CharField(24)` | `PENDING`, `APPROVED`, `REJECTED` (indexed) |
| `moderation_notes` | `TextField` | Admin review notes |
| `is_published` | `BooleanField` | Default `False`; requires legal marriage age check |
| `created_at` / `updated_at` | `DateTimeField` | Auto timestamps |

### 3.3 `profiles.ProfilePhoto`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUIDField` | PK |
| `profile` | `ForeignKey(MatrimonialProfile)` | Cascade delete, indexed |
| `image` | `ImageField` | Private storage path (`profile_photos/<uuid>.<ext>`) |
| `is_primary` | `BooleanField` | Default `False` |
| `moderation_status` | `CharField(24)` | `PENDING`, `APPROVED`, `REJECTED` |
| `created_at` | `DateTimeField` | Auto timestamp |

### 3.4 `profiles.ProfileView`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUIDField` | PK |
| `viewer` | `ForeignKey(User)` | Cascade delete, indexed |
| `viewed_profile` | `ForeignKey(MatrimonialProfile)` | Cascade delete |
| `viewed_at` | `DateTimeField` | Auto updated on visit |

- **UniqueConstraint:** `(viewer, viewed_profile)` to keep one recency entry per pair.

### 3.5 `preferences.PartnerPreference`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUIDField` | PK |
| `user` | `OneToOneField(User)` | Unique, cascade delete |
| `min_age` / `max_age` | `PositiveSmallIntegerField` | Default `21`..`35`; CheckConstraint `min_age <= max_age` |
| `min_height_cm` / `max_height_cm` | `PositiveSmallIntegerField` | Default `150`..`190`; CheckConstraint `min_height_cm <= max_height_cm` |
| `preferred_marital_statuses` | `JSONField` | List of strings |
| `preferred_locations` | `JSONField` | List of cities/states/countries |
| `preferred_educations` | `JSONField` | List of education levels |
| `preferred_occupations` | `JSONField` | List of occupations |
| `preferred_diets` | `JSONField` | List of diet values |
| `preferred_religions` | `JSONField` | Optional list |
| `preferred_communities` | `JSONField` | Optional list |
| `updated_at` / `created_at` | `DateTimeField` | Auto timestamps |

### 3.6 `interactions.Interest`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUIDField` | PK |
| `sender` | `ForeignKey(User)` | Cascade delete |
| `receiver` | `ForeignKey(User)` | Cascade delete |
| `status` | `CharField(20)` | `PENDING`, `ACCEPTED`, `REJECTED`, `CANCELLED` (indexed) |
| `message` | `CharField(300)` | Optional greeting |
| `responded_at` | `DateTimeField` | Nullable |
| `created_at` / `updated_at` | `DateTimeField` | Auto timestamps |

- **UniqueConstraint:** `(sender, receiver)` (prevents duplicate requests; cancelled requests may be re-activated or uniquely tracked).
- **CheckConstraint:** `sender != receiver`.

### 3.7 `interactions.ShortlistedProfile`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUIDField` | PK |
| `user` | `ForeignKey(User)` | Cascade delete |
| `target_profile` | `ForeignKey(MatrimonialProfile)` | Cascade delete |
| `note` | `CharField(250)` | Private user note |
| `created_at` | `DateTimeField` | Auto timestamp |

- **UniqueConstraint:** `(user, target_profile)`.

### 3.8 `interactions.BlockedProfile`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUIDField` | PK |
| `blocker` | `ForeignKey(User)` | Cascade delete |
| `blocked_user` | `ForeignKey(User)` | Cascade delete |
| `reason` | `CharField(200)` | Optional |
| `created_at` | `DateTimeField` | Auto timestamp |

- **UniqueConstraint:** `(blocker, blocked_user)`.
- **CheckConstraint:** `blocker != blocked_user`.

### 3.9 `interactions.ReportedProfile`
| Column | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUIDField` | PK |
| `reporter` | `ForeignKey(User)` | Cascade delete |
| `reported_user` | `ForeignKey(User)` | Cascade delete |
| `reason` | `CharField(50)` | `FAKE_PROFILE`, `HARASSMENT`, `INAPPROPRIATE_CONTENT`, `SCAM_OR_FINANCIAL`, `UNDERAGE_CONCERN`, `OTHER` |
| `details` | `TextField` | Required explanation |
| `status` | `CharField(24)` | `OPEN`, `UNDER_REVIEW`, `RESOLVED`, `DISMISSED` (indexed) |
| `reviewed_by` | `ForeignKey(User)` | Nullable, `SET_NULL` |
| `resolution_notes` | `TextField` | Admin resolution |
| `created_at` / `updated_at` | `DateTimeField` | Auto timestamps |

### 3.10 `messaging.Conversation` & `messaging.Message`
- **`Conversation`**: `id` (`UUID`), `participant_one` (`FK User`), `participant_two` (`FK User`), `created_at`, `updated_at`.
  - Normalized ordering (`participant_one_id < participant_two_id`) + **UniqueConstraint** `(participant_one, participant_two)`.
- **`Message`**: `id` (`UUID`), `conversation` (`FK Conversation`), `sender` (`FK User`), `body` (`TextField(max 2000)`), `is_read` (`BooleanField`), `created_at` (indexed `(conversation, created_at)`).

### 3.11 `notifications.Notification`
- `id` (`UUID`), `recipient` (`FK User`, indexed), `notification_type` (`CharField`), `title` (`CharField(140)`), `body` (`CharField(400)`), `target_url` (`CharField(200)`), `is_read` (`BooleanField`, indexed), `created_at` (`DateTimeField`).

### 3.12 `administration.AuditLog`
- `id` (`UUID`), `actor` (`FK User`, nullable `SET_NULL`), `action` (`CharField(80)`, indexed), `target_type` (`CharField(60)`), `target_id` (`CharField(64)`), `metadata` (`JSONField`, non-sensitive summary only), `ip_address` (`GenericIPAddressField`, nullable), `created_at` (`DateTimeField`, indexed).
