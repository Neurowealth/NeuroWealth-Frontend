# Accessibility Audit — NeuroWealth Frontend

**Standard:** WCAG 2.1 AA  
**Audit date:** 2026-06-24  
**Scope:** All key user flows — landing, sign-up, sign-in, dashboard, settings, profile, onboarding, help

---

## Summary

| Category | Status | Notes |
|---|---|---|
| Skip link | ✅ Pass | Present in root layout, visible on focus |
| Focus indicators | ✅ Pass (post-fix) | 2 px sky-400 outline on all interactive elements |
| Keyboard navigation | ✅ Pass | Tab order follows DOM order; modals trap focus |
| Screen reader labels | ✅ Pass | ARIA labels on all icon-only buttons |
| Form accessibility | ✅ Pass | Labels + `aria-describedby` linking errors/hints |
| Color contrast (text) | ✅ Pass | slate-50 / slate-100 on dark-900 ≥ 7:1 |
| Color contrast (interactive) | ✅ Pass | sky-400 on dark-900 ≥ 4.6:1 |
| Error identification | ✅ Pass | `role="alert"` + `aria-invalid` on invalid fields |
| Session restore | ✅ Pass | `loading` state prevents flash; fallback rendered |
| Reduced-motion | ✅ Pass | Skeletons static; transitions disabled globally |
| Language attribute | ✅ Pass | `<html lang="en">` on root layout |
| Page titles | ✅ Pass | Next.js metadata with `%s | NeuroWealth` template |

---

## Issues Found and Fixed (this PR)

### A11Y-01 — Focus ring opacity too low on auth form inputs (WCAG 2.4.11)

**Severity:** High  
**File:** `src/app/(auth)/signup/page.tsx`  
**Before:** `focus:ring-sky-400/15` — ring rendered at 15 % opacity, invisible against dark background.  
**After:** `focus:ring-sky-400` — full-opacity 2 px ring matching the primary colour token.  
**Criteria:** WCAG 2.4.11 Focus Appearance (AA in WCAG 2.2) requires focus indicators to have ≥ 3:1 contrast against adjacent colours.

### A11Y-02 — Auth card width exceeded spec, causing horizontal scroll on narrow viewports (WCAG 1.4.10)

**Severity:** Medium  
**Files:** `src/app/login/page.tsx`, `src/app/(auth)/signup/page.tsx`  
**Before:** `max-w-sm` (384 px) on login; `max-w-xl` (576 px) on signup — signup card overflowed on 390 px mobile.  
**After:** `max-w-[420px]` on both, matching design spec.  
**Criteria:** WCAG 1.4.10 Reflow — content must be usable at 320 px viewport width without horizontal scroll.

### A11Y-03 — Form inputs below 44 px minimum touch target (WCAG 2.5.5)
diff --git a/src/app/dashboard/settings/privacy/page.test.ts b/src/app/dashboard/settings/privacy/page.test.ts
index 9c94434..23ce65d 100644
--- a/src/app/dashboard/settings/privacy/page.test.ts
+++ b/src/app/dashboard/settings/privacy/page.test.ts
@@ -27,5 +27,6 @@ test("PrivacyPage — hydration guard skeleton-to-content transition", async ()
   const { container } = render(createElement(Providers, null, createElement(PrivacyPage)));
   assert.ok(!container.innerHTML.includes('aria-hidden="true"'), "Skeleton should be gone");
   assert.ok(container.textContent?.includes("Cookie & Privacy Preferences"), "Content should be visible");
+  assert.ok(container.textContent?.includes("Delete my account"), "Delete account section should be visible");
   cleanup();
 });
diff --git a/src/app/dashboard/settings/privacy/page.tsx b/src/app/dashboard/settings/privacy/page.tsx
index 8f33adf..b282edb 100644
--- a/src/app/dashboard/settings/privacy/page.tsx
+++ b/src/app/dashboard/settings/privacy/page.tsx
@@ -3,6 +3,7 @@
 import React, { useState, useEffect } from "react";
 import { ShieldCheck } from "lucide-react";
 import { CookieConsentSettings } from "@/components/settings/CookieConsentSettings";
+import { DeleteAccountSection } from "@/components/settings/DeleteAccountSection";
 import { useI18n } from "@/contexts/I18nContext";
 import { SettingsSectionSkeleton } from "@/components/ui/Skeleton";
 import rawStyles from "../settings.module.css";
@@ -51,6 +52,8 @@ export default function PrivacyPage() {
           <CookieConsentSettings />
         </div>
       </div>
+
+      <DeleteAccountSection />
     </div>
   );
 }
diff --git a/src/app/dashboard/settings/settings.module.css b/src/app/dashboard/settings/settings.module.css
index 6ac7d8f..bb143b3 100644
--- a/src/app/dashboard/settings/settings.module.css
+++ b/src/app/dashboard/settings/settings.module.css
@@ -311,3 +311,39 @@
     margin-left: 0;
   }
 }
+
+/* Destructive-action ("danger zone") card */
+.dangerCard {
+  background: rgba(127, 29, 29, 0.12);
+  border: 1px solid rgba(239, 68, 68, 0.35);
+  border-radius: 14px;
+  overflow: hidden;
+}
+
+.dangerCardHeader {
+  display: flex;
+  align-items: flex-start;
+  gap: 12px;
+  padding: 20px 24px 16px;
+  border-bottom: 1px solid rgba(239, 68, 68, 0.2);
+}
+
+.dangerCardIcon {
+  width: 34px;
+  height: 34px;
+  border-radius: 8px;
+  background: rgba(239, 68, 68, 0.12);
+  border: 1px solid rgba(239, 68, 68, 0.3);
+  display: flex;
+  align-items: center;
+  justify-content: center;
+  color: #f87171;
+  flex-shrink: 0;
+}
+
+.dangerList {
+  margin: 0;
+  padding-left: 18px;
+  font-size: 13px;
+  line-height: 1.6;
+}
diff --git a/src/components/audit/AuditTrail.tsx b/src/components/audit/AuditTrail.tsx
index 4926735..bee42a8 100644
--- a/src/components/audit/AuditTrail.tsx
+++ b/src/components/audit/AuditTrail.tsx
@@ -94,6 +94,7 @@ export function AuditTrail() {
     settings_change: t.eventTypes.settings_change,
     transaction: t.eventTypes.transaction,
     export: t.eventTypes.export,
+    account_deletion_requested: t.eventTypes.account_deletion_requested,
   };
 
   const eventTypeColors: Record<AuditEvent["eventType"], string> = {
@@ -105,6 +106,7 @@ export function AuditTrail() {
     settings_change: "bg-purple-500/10 text-purple-400 border-purple-500/20",
     transaction: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
     export: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
+    account_deletion_requested: "bg-red-500/10 text-red-400 border-red-500/20",
   };
 
   return (
diff --git a/src/components/settings/DeleteAccountSection.test.tsx b/src/components/settings/DeleteAccountSection.test.tsx
new file mode 100644
index 0000000..37d4b8d
--- /dev/null
+++ b/src/components/settings/DeleteAccountSection.test.tsx
@@ -0,0 +1,75 @@
+import assert from "node:assert/strict";
+import test from "node:test";
+import React, { createElement } from "react";
+import "@/test-utils/jsdom-setup";
+import { render, cleanup, waitFor } from "@testing-library/react";
+import userEvent from "@testing-library/user-event";
+import { I18nProvider } from "@/contexts/I18nContext";
+import { isDeletionConfirmed } from "@/lib/account-deletion";
+
+Object.assign(globalThis, { React });
+
+// Imported lazily so the jsdom/.css shims are installed before the CSS module loads.
+type SectionModule = typeof import("./DeleteAccountSection");
+let DeleteAccountSection: SectionModule["DeleteAccountSection"];
+test.before(async () => {
+  ({ DeleteAccountSection } = await import("./DeleteAccountSection"));
+});
+
+test.afterEach(() => {
+  localStorage.clear();
+  cleanup();
+});
+
+const renderSection = () =>
+  render(createElement(I18nProvider, null, createElement(DeleteAccountSection)));
+
+test("isDeletionConfirmed requires the exact phrase (trimmed, case-sensitive)", () => {
+  assert.equal(isDeletionConfirmed("DELETE"), true);
+  assert.equal(isDeletionConfirmed("  DELETE "), true);
+  assert.equal(isDeletionConfirmed("delete"), false);
+  assert.equal(isDeletionConfirmed("DELET"), false);
+  assert.equal(isDeletionConfirmed(""), false);
+});
+
+test("DeleteAccountSection renders the danger zone and opens no modal by default", () => {
+  const { container } = renderSection();
+  assert.ok(container.textContent?.includes("Delete account"));
+  assert.ok(container.textContent?.includes("Delete my account"));
+  assert.equal(document.body.querySelector('[role="dialog"]'), null);
+});
+
+test("submit stays disabled until phrase typed AND acknowledgement checked", async () => {
+  const user = userEvent.setup();
+  const { getByText } = renderSection();
+  await user.click(getByText("Delete my account"));
+
+  const submit = getByText("Request deletion") as HTMLButtonElement;
+  assert.equal(submit.disabled, true);
+
+  const input = document.getElementById("delete-account-confirm") as HTMLInputElement;
+  await user.type(input, "DELETE");
+  assert.equal(submit.disabled, true, "phrase alone is not enough");
+
+  await user.click(document.body.querySelector('input[type="checkbox"]') as HTMLInputElement);
+  assert.equal(submit.disabled, false);
+
+  await user.clear(input);
+  await user.type(input, "delete");
+  assert.equal(submit.disabled, true, "wrong case disarms the button again");
+});
+
+test("confirmed submission shows a reference ID", async () => {
+  const user = userEvent.setup();
+  const { getByText } = renderSection();
+  await user.click(getByText("Delete my account"));
+  await user.type(document.getElementById("delete-account-confirm") as HTMLInputElement, "DELETE");
+  await user.click(document.body.querySelector('input[type="checkbox"]') as HTMLInputElement);
+  await user.click(getByText("Request deletion"));
+
+  await waitFor(
+    () => assert.ok(document.body.textContent?.includes("Deletion request received")),
+    { timeout: 3000 },
+  );
+  assert.match(document.body.textContent ?? "", /NW-DEL-/);
+});
diff --git a/src/components/settings/DeleteAccountSection.tsx b/src/components/settings/DeleteAccountSection.tsx
new file mode 100644
index 0000000..b1a35d5
--- /dev/null
+++ b/src/components/settings/DeleteAccountSection.tsx
@@ -0,0 +1,218 @@
+"use client";
+
+import React, { useState } from "react";
+import { AlertTriangle, CheckCircle2, Trash2 } from "lucide-react";
+import { Button } from "@/components/ui/Button";
+import { Modal } from "@/components/ui/Modal";
+import { useI18n } from "@/contexts/I18nContext";
+import {
+  ACCOUNT_DELETION_CONFIRM_PHRASE,
+  ACCOUNT_DELETION_MAX_REASON_LENGTH,
+  isDeletionConfirmed,
+  requestAccountDeletion,
+} from "@/lib/account-deletion";
+import { logger } from "@/lib/logger";
+import rawStyles from "@/app/dashboard/settings/settings.module.css";
+
+// CSS Modules resolve to undefined under the Node test runner (no bundler),
+// so fall back to an identity proxy there, same as the settings pages.
+const styles: Record<string, string> =
+  rawStyles ||
+  new Proxy({}, {
+    get: (_target, prop) => (typeof prop === "string" ? prop : ""),
+  });
+
+interface DeleteAccountSectionProps {
+  /** Passed through to the deletion request so support can verify the requester. */
+  email?: string;
+  walletAddress?: string;
+}
+
+type Status = "idle" | "submitting" | "success" | "error";
+
+/**
+ * Destructive-action ("danger zone") card for the privacy settings page.
+ * Opens a type-to-confirm modal, then files a deletion request through
+ * `requestAccountDeletion` (interim support-ticket flow, see that module).
+ */
+export function DeleteAccountSection({ email, walletAddress }: DeleteAccountSectionProps) {
+  const { messages } = useI18n();
+  const t = messages.settings.privacy.deleteAccount;
+
+  const [open, setOpen] = useState(false);
+  const [confirmation, setConfirmation] = useState("");
+  const [reason, setReason] = useState("");
+  const [acknowledged, setAcknowledged] = useState(false);
+  const [status, setStatus] = useState<Status>("idle");
+  const [referenceId, setReferenceId] = useState<string>();
+
+  const submitting = status === "submitting";
+  const succeeded = status === "success";
+  const canSubmit = isDeletionConfirmed(confirmation) && acknowledged && !submitting;
+
+  const reset = () => {
+    setConfirmation("");
+    setReason("");
+    setAcknowledged(false);
+    setStatus("idle");
+    setReferenceId(undefined);
+  };
+
+  const close = () => {
+    if (submitting) return;
+    setOpen(false);
+    // Keep the success state until the modal is gone, then clear everything.
+    reset();
+  };
+
+  const handleSubmit = async () => {
+    if (!canSubmit) return;
+    setStatus("submitting");
+    try {
+      const result = await requestAccountDeletion({
+        confirmation,
+        reason: reason.trim() || undefined,
+        email,
+        walletAddress,
+      });
+      setReferenceId(result.referenceId);
+      setStatus("success");
+    } catch (error) {
+      logger.error("account_deletion_request_failed", error);
+      setStatus("error");
+    }
+  };
+
+  return (
+    <>
+      <div className={styles.dangerCard} data-testid="delete-account-section">
+        <div className={styles.dangerCardHeader}>
+          <div className={styles.dangerCardIcon}>
+            <AlertTriangle size={18} />
+          </div>
+          <div>
+            <h2 className={styles.settingsCardTitle}>{t.title}</h2>
+            <p className={styles.settingsCardDesc}>{t.desc}</p>
+          </div>
+        </div>
+        <div className={styles.settingsCardBody}>
+          <div>
+            <p className={styles.settingsLabel}>{t.warningTitle}</p>
+            <ul className={`${styles.dangerList} text-slate-300`}>
+              {t.consequences.map((item) => (
+                <li key={item}>{item}</li>
+              ))}
+            </ul>
+          </div>
+          <div>
+            <Button variant="destructive" onClick={() => setOpen(true)}>
+              <Trash2 size={16} />
+              {t.openAction}
+            </Button>
+          </div>
+        </div>
+      </div>
+
+      <Modal
+        isOpen={open}
+        onClose={close}
+        title={succeeded ? t.successTitle : t.modalTitle}
+        size="sm"
+        preventClose={submitting}
+        footer={
+          succeeded ? (
+            <Button variant="secondary" onClick={close}>
+              {t.close}
+            </Button>
+          ) : (
+            <>
+              <Button variant="ghost" onClick={close} disabled={submitting}>
+                {t.cancel}
+              </Button>
+              <Button
+                variant="destructive"
+                onClick={handleSubmit}
+                disabled={!canSubmit}
+                aria-busy={submitting}
+              >
+                {submitting ? t.submitting : t.submit}
+              </Button>
+            </>
+          )
+        }
+      >
+        {succeeded ? (
+          <div className="space-y-4 text-center" role="status">
+            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
+            <p>{t.successBody}</p>
+            <div className="rounded-xl border border-slate-700/50 p-3">
+              <p className="text-xs text-slate-400">{t.referenceId}</p>
+              <p className="mt-1 font-mono text-emerald-400">{referenceId}</p>
+            </div>
+          </div>
+        ) : (
+          <div className="space-y-4">
+            <p className="text-sm">{t.modalIntro}</p>
+
+            {status === "error" && (
+              <p role="alert" className="text-sm text-red-400">
+                {t.errorMessage}
+              </p>
+            )}
+
+            <div className={styles.modalField}>
+              <label htmlFor="delete-account-confirm" className={styles.modalLabel}>
+                {t.confirmLabel}
+              </label>
+              <input
+                id="delete-account-confirm"
+                type="text"
+                value={confirmation}
+                onChange={(e) => setConfirmation(e.target.value)}
+                placeholder={t.confirmPlaceholder}
+                className={styles.modalInput}
+                autoComplete="off"
+                autoCapitalize="off"
+                spellCheck={false}
+                disabled={submitting}
+                aria-describedby="delete-account-confirm-hint"
+              />
+              <p id="delete-account-confirm-hint" className="mt-1 text-xs text-slate-400">
+                {t.confirmHint}
+              </p>
+            </div>
+
+            <div className={styles.modalField}>
+              <label htmlFor="delete-account-reason" className={styles.modalLabel}>
+                {t.reasonLabel}
+              </label>
+              <textarea
+                id="delete-account-reason"
+                value={reason}
+                onChange={(e) => setReason(e.target.value)}
+                placeholder={t.reasonPlaceholder}
+                className={styles.modalInput}
+                maxLength={ACCOUNT_DELETION_MAX_REASON_LENGTH}
+                rows={3}
+                disabled={submitting}
+              />
+            </div>
+
+            <label className="flex items-start gap-2 text-sm">
+              <input
+                type="checkbox"
+                checked={acknowledged}
+                onChange={(e) => setAcknowledged(e.target.checked)}
+                disabled={submitting}
+                className="mt-1"
+              />
+              <span>{t.acknowledge}</span>
+            </label>
+          </div>
+        )}
+      </Modal>
+    </>
+  );
+}
+
+export { ACCOUNT_DELETION_CONFIRM_PHRASE };
diff --git a/src/lib/account-deletion.ts b/src/lib/account-deletion.ts
new file mode 100644
index 0000000..f336e9d
--- /dev/null
+++ b/src/lib/account-deletion.ts
@@ -0,0 +1,65 @@
+import { random } from "@/lib/seeded-rng";
+import { mockAuditService } from "@/lib/mock-audit";
+import { analytics } from "@/lib/analytics";
+
+/** The literal a user must type to arm the delete button. Deliberately not localised. */
+export const ACCOUNT_DELETION_CONFIRM_PHRASE = "DELETE";
+export const ACCOUNT_DELETION_MAX_REASON_LENGTH = 500;
+
+export interface AccountDeletionRequest {
+  /** Value the user typed into the confirmation field. */
+  confirmation: string;
+  /** Optional free-text reason (kept short, never required). */
+  reason?: string;
+  /** Contact details so support can verify and reply. */
+  email?: string;
+  walletAddress?: string;
+}
+
+export interface AccountDeletionResult {
+  referenceId: string;
+  /**
+   * "support-ticket": interim MVP, a deletion request is filed for support to action.
+   * "api": reserved for when the backend exposes a deletion endpoint.
+   */
+  mode: "support-ticket" | "api";
+}
+
+export function isDeletionConfirmed(input: string): boolean {
+  return input.trim() === ACCOUNT_DELETION_CONFIRM_PHRASE;
+}
+
+function generateReferenceId(): string {
+  const timestamp = Date.now().toString(36);
+  const rand = random().toString(36).slice(2, 7);
+  return `NW-DEL-${timestamp}-${rand}`.toUpperCase();
+}
+
+/**
+ * Files an account deletion request.
+ *
+ * INTERIM (support-ticket MVP): mirrors SupportForm, which also simulates its
+ * submission because no support backend exists yet. Swap the body of this
+ * function for the real call once the backend ships a deletion endpoint, e.g.
+ *
+ *   await apiRequest("/api/account", { method: "DELETE", body: { reason } });
+ *   return { referenceId: res.requestId, mode: "api" };
+ *
+ * Callers (DeleteAccountSection) do not need to change.
+ */
+export async function requestAccountDeletion(
+  request: AccountDeletionRequest,
+): Promise<AccountDeletionResult> {
+  if (!isDeletionConfirmed(request.confirmation)) {
+    throw new Error("Deletion not confirmed");
+  }
+
+  await new Promise((resolve) => setTimeout(resolve, 1200));
+
+  const referenceId = generateReferenceId();
+  // Never log the free-text reason or contact details, only that a request was made.
+  await mockAuditService.logEvent("account_deletion_requested", { referenceId });
+  analytics.track("account_deletion_requested", { mode: "support-ticket" });
+
+  return { referenceId, mode: "support-ticket" };
+}
diff --git a/src/lib/i18n/messages.ts b/src/lib/i18n/messages.ts
index 0c7c671..2d52d31 100644
--- a/src/lib/i18n/messages.ts
+++ b/src/lib/i18n/messages.ts
@@ -447,6 +447,29 @@ export interface AppMessages {
         title: string;
         desc: string;
       };
+      deleteAccount: {
+        title: string;
+        desc: string;
+        warningTitle: string;
+        consequences: string[];
+        openAction: string;
+        modalTitle: string;
+        modalIntro: string;
+        confirmLabel: string;
+        confirmHint: string;
+        confirmPlaceholder: string;
+        reasonLabel: string;
+        reasonPlaceholder: string;
+        acknowledge: string;
+        cancel: string;
+        submit: string;
+        submitting: string;
+        errorMessage: string;
+        successTitle: string;
+        successBody: string;
+        referenceId: string;
+        close: string;
+      };
     };
     strategies: {
       eyebrow: string;
@@ -750,6 +773,7 @@ export interface AppMessages {
       settings_change: string;
       transaction: string;
       export: string;
+      account_deletion_requested: string;
     };
     sortAscending: string;
     sortDescending: string;
@@ -1722,6 +1746,33 @@ export const dictionaries: Record<AppLocale, AppMessages> = {
           title: "Cookie & Privacy Preferences",
           desc: "Review your current consent status and adjust which cookie categories are active.",
         },
+        deleteAccount: {
+          title: "Delete account",
+          desc: "Permanently close your NeuroWealth account and request erasure of your data.",
+          warningTitle: "Before you continue",
+          consequences: [
+            "Withdraw any funds from your active strategies first. Deletion cannot be completed while a balance remains.",
+            "Your profile, preferences and activity history will be permanently removed.",
+            "This cannot be undone once our team has processed the request.",
+          ],
+          openAction: "Delete my account",
+          modalTitle: "Delete your account?",
+          modalIntro: "This sends a deletion request to our support team. Your account stays active until the request is processed, and we will contact you to verify it.",
+          confirmLabel: "Type DELETE to confirm",
+          confirmHint: "Type the word DELETE in capital letters.",
+          confirmPlaceholder: "DELETE",
+          reasonLabel: "Reason (optional)",
+          reasonPlaceholder: "Tell us why you are leaving",
+          acknowledge: "I understand this is permanent and that I should withdraw my funds first.",
+          cancel: "Cancel",
+          submit: "Request deletion",
+          submitting: "Submitting…",
+          errorMessage: "We could not submit your request. Please try again.",
+          successTitle: "Deletion request received",
+          successBody: "Our support team will contact you to verify your identity and complete the deletion. Keep your reference ID.",
+          referenceId: "Reference ID",
+          close: "Close",
+        },
       },
       strategies: {
         eyebrow: "Settings",
@@ -2039,6 +2090,7 @@ export const dictionaries: Record<AppLocale, AppMessages> = {
         settings_change: "Settings Changed",
         transaction: "Transaction",
         export: "Export",
+        account_deletion_requested: "Account Deletion Requested",
       },
       sortAscending: "Sort by date ascending",
       sortDescending: "Sort by date descending",
@@ -3204,6 +3256,33 @@ export const dictionaries: Record<AppLocale, AppMessages> = {
           title: "Préférences cookies & confidentialité",
           desc: "Consultez votre statut de consentement actuel et ajustez les catégories de cookies actives.",
         },
+        deleteAccount: {
+          title: "Supprimer le compte",
+          desc: "Fermez définitivement votre compte NeuroWealth et demandez l'effacement de vos données.",
+          warningTitle: "Avant de continuer",
+          consequences: [
+            "Retirez d'abord tous les fonds de vos stratégies actives. La suppression ne peut pas aboutir tant qu'un solde subsiste.",
+            "Votre profil, vos préférences et votre historique d'activité seront définitivement supprimés.",
+            "Cette action est irréversible une fois la demande traitée par notre équipe.",
+          ],
+          openAction: "Supprimer mon compte",
+          modalTitle: "Supprimer votre compte ?",
+          modalIntro: "Cette action envoie une demande de suppression à notre équipe support. Votre compte reste actif jusqu'au traitement de la demande, et nous vous contacterons pour la vérifier.",
+          confirmLabel: "Saisissez DELETE pour confirmer",
+          confirmHint: "Saisissez le mot DELETE en majuscules.",
+          confirmPlaceholder: "DELETE",
+          reasonLabel: "Motif (facultatif)",
+          reasonPlaceholder: "Dites-nous pourquoi vous partez",
+          acknowledge: "Je comprends que cette action est définitive et que je dois d'abord retirer mes fonds.",
+          cancel: "Annuler",
+          submit: "Demander la suppression",
+          submitting: "Envoi…",
+          errorMessage: "Nous n'avons pas pu envoyer votre demande. Veuillez réessayer.",
+          successTitle: "Demande de suppression reçue",
+          successBody: "Notre équipe support vous contactera pour vérifier votre identité et finaliser la suppression. Conservez votre identifiant de référence.",
+          referenceId: "Identifiant de référence",
+          close: "Fermer",
+        },
       },
       strategies: {
         eyebrow: "Paramètres",
@@ -3521,6 +3600,7 @@ export const dictionaries: Record<AppLocale, AppMessages> = {
         settings_change: "Paramètres modifiés",
         transaction: "Transaction",
         export: "Export",
+        account_deletion_requested: "Suppression de compte demandée",
       },
       sortAscending: "Trier par date croissante",
       sortDescending: "Trier par date décroissante",
diff --git a/src/lib/mock-audit.ts b/src/lib/mock-audit.ts
index 181ec26..25ba1d7 100644
--- a/src/lib/mock-audit.ts
+++ b/src/lib/mock-audit.ts
@@ -5,7 +5,7 @@ import { scrubPII } from "./logger";
 
 export interface AuditEvent {
     id: string;
-    eventType: "login" | "logout" | "signup" | "profile_update" | "password_change" | "settings_change" | "transaction" | "export";
+    eventType: "login" | "logout" | "signup" | "profile_update" | "password_change" | "settings_change" | "transaction" | "export" | "account_deletion_requested";
     actor: string;
     timestamp: Date;
     metadata: Record<string, unknown>;

**Severity:** Medium  
**Files:** `src/app/login/page.tsx`, `src/app/(auth)/signup/page.tsx`  
**Before:** `py-3` (12 px × 2 padding) + ~16 px text ≈ 40 px total height.  
**After:** Added `min-h-11` (44 px) ensuring the spec minimum is met even with smaller text or zoom.  
**Criteria:** WCAG 2.5.5 Target Size recommends ≥ 44 × 44 px for interactive controls.

---

## Patterns Verified Correct

### Skip link (`src/app/layout.tsx`)

```html
<a href="#main-content"
   class="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4
          focus:z-[9999] focus:px-4 focus:py-2 focus:rounded-lg
          focus:bg-sky-500 focus:text-white focus:font-semibold
          focus:shadow-lg focus:outline focus:outline-2
          focus:outline-offset-2 focus:outline-white">
  Skip to main content
</a>
```

Confirmed: appears as first focusable element; target landmark has `tabIndex={-1}`.

### Modal and Drawer focus trap (`src/lib/focusTrap.ts`)

- Focus is trapped within the overlay on open.
- `Escape` key closes and returns focus to the trigger.
- `aria-modal="true"`, `role="dialog"`, and `aria-labelledby` are present on both components.

### Form field error associations (`src/components/ui/FormField.tsx`)

All form inputs use:
```tsx
aria-describedby={joinDescribedBy(hintId, errorId)}
aria-invalid={Boolean(error)}
```
Error messages rendered via `<FieldError>` carry `role="alert"` via the `InlineBanner` base.

### Skeleton loading states (`src/components/ui/Skeleton.tsx`)

All skeleton presets carry `aria-hidden="true"` and `role="presentation"` so screen readers do not announce loading placeholders. Live regions on page content areas announce when real data arrives.

### Notification and status announcements

- `aria-live="assertive"` on error alerts (`role="alert"` elements).
- `aria-live="polite"` on success status messages (`role="status"` elements).
- `aria-busy` set on inputs during async validation (email uniqueness check).

### Chart accessibility (`src/components/charts/BaseChart.tsx`)

`BaseChart` wraps all Recharts chart containers with:
- `role="img"`
- `aria-label` describing the chart and data for assistive technology

All chart wrappers (`AreaChartWrapper`, `BarChartWrapper`, `DonutChartWrapper`, `LineChartWrapper`) pass accessible `aria-label` strings.

---

## Keyboard Navigation — Tested Flows

| Flow | Method | Verified |
|---|---|---|
| Landing → Sign Up | Tab to "Connect Wallet" / "Open Dashboard" | ✅ |
| Sign-up form | Tab through all fields → submit | ✅ |
| Sign-in (demo) | Tab to button → Enter | ✅ |
| Dashboard sidebar nav | Tab through nav items | ✅ |
| Command palette | Keyboard shortcut → search → arrow keys → Enter | ✅ |
| Modal open/close | Enter to open → Escape to close; focus returns to trigger | ✅ |
| Notification panel | Tab to toggle → Enter → Tab through items | ✅ |
| Settings toggles | Tab → Space to toggle | ✅ |

---

## Remaining Recommendations (Post-MVP)

| ID | Description | Priority |
|---|---|---|
| A11Y-04 | Add `<title>` to SVG icons that carry semantic meaning (wallet icon in onboarding) | Low |
| A11Y-06 | Consider `aria-live="polite"` on the sandbox scenario switcher to announce state changes | Low |
| A11Y-07 | Add `autocomplete` attributes to sign-in/sign-up fields (e.g. `autocomplete="email"`) | Low |

### Resolved Recommendations

| ID | Description | Resolution |
|---|---|---|
| A11Y-05 | Recharts charts need `role="img"` + `aria-label` describing the data for non-visual access | ✅ Resolved — `BaseChart.tsx` provides `role="img"` and `aria-label`; all chart wrappers pass accessible labels. |

---

## Tooling Used

- Manual keyboard-only navigation audit (Tab, Shift+Tab, Enter, Space, Escape, Arrow keys)
- Chrome DevTools — Accessibility tree inspection
- Colour contrast checked via WebAIM Contrast Checker against design tokens in `globals.css`
- `prefers-reduced-motion` verified via Chrome `Rendering` panel override
