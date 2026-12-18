# Component Patterns

## DataBoundary

`DataBoundary` is a reusable UI component for handling data loading states, errors, and success states in a consistent manner across the application.

### When to Use DataBoundary

Use `DataBoundary` for:
- **Data-dependent sections** within a page that have their own loading, error, and success states
- **Independent chunks** of content that can fail or load independently from the rest of the page
- **Modal or drawer content** that needs to manage its own data lifecycle
- **Nested layouts** where different sections have different data sources

**Do not use** `DataBoundary` for:
- Page-level loading states (use page-level skeleton or loading UI instead)
- Global application state errors
- Content that always loads synchronously

### Page-Level vs DataBoundary

#### Page-Level Loading/Error
Use when the entire page depends on the same data:
```tsx
export default function DashboardPage() {
  const { data, loading, error } = usePortfolioData();

  if (loading) return <DashboardSkeleton />;
  if (error) return <ErrorPage error={error} />;

  return <Dashboard data={data} />;
}
```

#### DataBoundary
Use when specific sections have independent data:
```tsx
export default function DashboardPage() {
  const [portfolioLoading, portfolioError, portfolio] = usePortfolioData();
  const [activitiesLoading, activitiesError, activities] = useActivities();

  return (
    <div className="grid gap-4">
      <DataBoundary
        loading={portfolioLoading}
        error={portfolioError}
        onRetry={() => refetchPortfolio()}
        skeleton={<PortfolioSkeleton />}
        label="portfolio data"
      >
        <PortfolioCard data={portfolio!} />
      </DataBoundary>

      <DataBoundary
        loading={activitiesLoading}
        error={activitiesError}
        onRetry={() => refetchActivities()}
        skeleton={<ActivitiesSkeleton />}
        label="recent activity"
      >
        <ActivityList items={activities!} />
      </DataBoundary>
    </div>
  );
}
```

### API

```tsx
interface DataBoundaryProps {
  loading: boolean;
  error: Error | null;
  onRetry?: () => void;
  skeleton?: React.ReactNode;
  label?: string;
  children: React.ReactNode;
}
```

- **loading**: Whether data is being fetched
- **error**: Error object, if any occurred
- **onRetry**: Callback function when user clicks retry button (optional)
- **skeleton**: Custom loading UI shown while loading. Defaults to a generic skeleton (optional)
- **label**: Context label for error messages, e.g., "portfolio data", "user settings" (optional, defaults to "data")
- **children**: Content to render on success

### Examples

#### Basic Usage
```tsx
<DataBoundary
  loading={isLoading}
  error={error}
  skeleton={<MyComponentSkeleton />}
>
  <MyComponent data={data} />
</DataBoundary>
```

#### With Retry Handler
```tsx
<DataBoundary
  loading={isLoading}
  error={error}
  onRetry={() => refetch()}
  skeleton={<MyComponentSkeleton />}
  label="transaction details"
>
  <TransactionDetails transaction={transaction!} />
</DataBoundary>
```

#### In a Modal
```tsx
function TransactionModal({ transactionId }) {
  const { data, loading, error, refetch } = useTransaction(transactionId);

  return (
    <Modal>
      <DataBoundary
        loading={loading}
        error={error}
        onRetry={refetch}
        skeleton={<TransactionSkeleton />}
        label="transaction"
      >
        <TransactionForm transaction={data!} />
      </DataBoundary>
    </Modal>
  );
}
```

### States

#### Loading State
When `loading` is `true`:
- Shows the `skeleton` prop (or a generic skeleton if not provided)
- Disables user interactions appropriately

#### Error State
When `error` is not `null`:
- Shows an inline error banner with the error message
- Displays the provided `label` for context ("Failed to load {label}")
- Shows a retry button if `onRetry` is provided

#### Success State
When `loading` is `false` and `error` is `null`:
- Renders the provided `children`

### Error Messages
Error messages are auto-generated based on the `label` prop:
- "Failed to load {label}" (e.g., "Failed to load portfolio data")
- The error's actual message is displayed as secondary text

If you need more context-specific error messages, handle the error state separately at the page level rather than relying on DataBoundary.

### Current Usage

The DataBoundary component is currently used in the following locations:

1. **Transaction History Page** (`src/app/dashboard/history/page.tsx`)
   - Wraps the transaction history list with loading skeleton and error handling
   - Provides retry functionality for failed data fetches
   - Handles empty state within the boundary

2. **Notifications Page** (`src/app/dashboard/notifications/page.tsx`)
   - Wraps the notification inbox component
   - Manages loading states with custom skeleton
   - Provides retry functionality for failed notification fetches

---

## UI Primitives (`src/components/ui/`)

Shared, dependency-light primitives. Prefer these over one-off markup so spacing, focus, and theme behavior stay consistent. All are exported from `src/components/ui/index.ts`.

### Button

```tsx
type Variant = "primary" | "secondary" | "ghost" | "destructive";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant; // default: "primary"
  size?: Size;       // default: "md"
}
```

| Prop | Values | Notes |
|------|--------|-------|
| `variant` | `primary` \| `secondary` \| `ghost` \| `destructive` | `primary` filled sky, `secondary` outline, `ghost` text-only, `destructive` filled red |
| `size` | `sm` \| `md` \| `lg` | All sizes use `rounded-lg` |

```tsx
<Button variant="primary" size="md" onClick={submit}>Save</Button>
<Button variant="destructive" onClick={remove}>Delete</Button>
```

Disabled styling (`opacity-50`, `cursor-not-allowed`) is applied automatically via the `disabled` attribute.

### FormField

Wraps a control with label, hint, and error wiring (`id`, `aria-invalid`, `aria-describedby`). Children is a render prop so the control receives the wired props.

```tsx
interface FormFieldProps {
  id: string;
  label?: ReactNode;
  error?: string;
  hint?: ReactNode;
  children: (props: FormFieldControlProps) => ReactNode;
  required?: boolean;
  className?: string;
  labelClassName?: string;
  hintClassName?: string;
  errorClassName?: string;
  errorIcon?: boolean;      // default: true
  errorCompact?: boolean;   // default: false
}

interface FormFieldControlProps {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby"?: string;
}
```

```tsx
<FormField id="email" label="Email" hint="We never share this" error={errors.email} required>
  {(props) => <Input {...props} type="email" value={email} onChange={onEmailChange} />}
</FormField>
```

Use `FormField` (not bare `Input` label props) when the form needs shared validation copy or accessible error association.

### Modal

Centered dialog with focus trap, body scroll lock, and Escape-to-close. Rendered through a portal at the shared `z-modal` tier.

```tsx
type ModalSize = "sm" | "md" | "lg";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  preventClose?: boolean; // default: false
  size?: ModalSize;       // default: "md"
}
```

```tsx
<Modal isOpen={open} onClose={() => setOpen(false)} title="Confirm" size="sm" footer={<Button onClick={confirm}>Confirm</Button>}>
  <p>Are you sure?</p>
</Modal>
```

`preventClose` blocks Escape and backdrop-click dismissal for destructive confirmations.

### Drawer

Slide-over panel with the same focus-trap, scroll-lock, and Escape behavior as `Modal`.

```tsx
interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  preventClose?: boolean;   // default: false
  side?: "left" | "right";  // default: "right"
}
```

```tsx
<Drawer isOpen={open} onClose={close} title="Filters" side="right">
  <FilterForm />
</Drawer>
```

Choose `Drawer` for secondary/filter content that should not obscure the page context; choose `Modal` for focused tasks and confirmations.

### Other primitives (quick reference)

| Component | Key props | Purpose |
|-----------|-----------|---------|
| `Input` | `label`, `hint`, `error`, `variant` (`default`/`error`/`success`) | Text input with built-in hint/error aria wiring |
| `Badge` | `variant` (`default`/`success`/`warning`/`error`/`info`), `size` (`sm`/`md`) | Status / category pill |
| `Card` | `variant` (`default`/`elevated`/`outlined`), `glow` | Surface container with standard border and shadow |
| `DataTable` | `columns`, `data`, plus sorting/pagination props | Typed table with shared cell and header styles |
| `EmptyState` | `title`, `description`, `action` | Zero-data placeholder |
| `ErrorBlock` | `message`, `onRetry` | Inline error with optional retry |
| `Spinner` | `title`, `className` | Accessible loading indicator |
| `Switch` | `checked`, `onCheckedChange`, `label` | Toggle with focus-visible ring |
| `Tooltip` | `label` | Hover/focus tooltip wrapper |
| `DataBoundary` | see above | Loading/error/success boundary for async sections |
