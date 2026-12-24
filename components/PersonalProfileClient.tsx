'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Camera,
  Check,
  Loader2,
  Mail,
  Pencil,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  deleteAccountAction,
  requestAccountEmailChangeAction,
  updatePersonalProfileAction,
} from '@/lib/actions/account.actions';

interface PersonalProfile {
  name: string;
  email: string;
  image: string | null;
  dateOfBirth: string;
  gender: string;
  maritalStatus: string;
  occupation: string;
  incomeRange: string;
}

const INPUT_CLASS =
  'h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-sm text-[var(--foreground)] outline-none transition focus:border-indigo-500';

const PROFILE_OPTION_LABELS: Record<string, Record<string, string>> = {
  gender: {
    female: 'Female',
    male: 'Male',
    non_binary: 'Non-binary',
    other: 'Other',
    prefer_not_to_say: 'Prefer not to say',
  },
  maritalStatus: {
    single: 'Single',
    married: 'Married',
    divorced: 'Divorced',
    widowed: 'Widowed',
    prefer_not_to_say: 'Prefer not to say',
  },
  incomeRange: {
    under_5_lakh: 'Under ₹5 lakh',
    '5_to_10_lakh': '₹5 lakh – ₹10 lakh',
    '10_to_25_lakh': '₹10 lakh – ₹25 lakh',
    '25_to_50_lakh': '₹25 lakh – ₹50 lakh',
    over_50_lakh: 'Over ₹50 lakh',
    prefer_not_to_say: 'Prefer not to say',
  },
};

function getProfileOptionLabel(group: string, value: string) {
  if (!value) return '—';
  return PROFILE_OPTION_LABELS[group]?.[value] || value;
}

function formatDateOfBirth(value: string) {
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!value || Number.isNaN(timestamp)) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(timestamp));
}

async function getApiError(response: Response, fallback: string) {
  const body = (await response.json().catch(() => null)) as { error?: string } | null;
  return body?.error || fallback;
}

export default function PersonalProfileClient({ user }: { user: PersonalProfile }) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [image, setImage] = useState(user.image);
  const [dateOfBirth, setDateOfBirth] = useState(user.dateOfBirth);
  const [gender, setGender] = useState(user.gender);
  const [maritalStatus, setMaritalStatus] = useState(user.maritalStatus);
  const [occupation, setOccupation] = useState(user.occupation);
  const [incomeRange, setIncomeRange] = useState(user.incomeRange);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [emailVerificationPending, setEmailVerificationPending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmed, setDeleteConfirmed] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const initials =
    name
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'U';
  const displayImage = previewUrl || (removeImage ? null : image);
  const profileDetails = [
    { label: 'Date of Birth', value: formatDateOfBirth(dateOfBirth) },
    { label: 'Gender', value: getProfileOptionLabel('gender', gender) },
    { label: 'Marital Status', value: getProfileOptionLabel('maritalStatus', maritalStatus) },
    { label: 'Occupation', value: occupation || '—' },
    { label: 'Annual Income Range', value: getProfileOptionLabel('incomeRange', incomeRange) },
  ];

  useEffect(() => {
    if (!selectedImage) {
      setPreviewUrl(null);
      return;
    }

    const url = URL.createObjectURL(selectedImage);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedImage]);

  const handleImageSelection = (file?: File) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Choose a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Profile pictures must be 5 MB or smaller.');
      return;
    }
    setSelectedImage(file);
    setRemoveImage(false);
  };

  const cancelChanges = () => {
    setName(user.name);
    setEmail(user.email);
    setDateOfBirth(user.dateOfBirth);
    setGender(user.gender);
    setMaritalStatus(user.maritalStatus);
    setOccupation(user.occupation);
    setIncomeRange(user.incomeRange);
    setSelectedImage(null);
    setRemoveImage(false);
    setEmailVerificationPending(false);
    setEditing(false);
  };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);

    try {
      const profileResult = await updatePersonalProfileAction({
        name,
        dateOfBirth,
        gender,
        maritalStatus,
        occupation,
        incomeRange,
      });
      if (!profileResult.success) {
        toast.error('Unable to save profile', { description: profileResult.error });
        return;
      }

      if (selectedImage) {
        const response = await fetch('/api/account/avatar', {
          method: 'PUT',
          headers: { 'Content-Type': selectedImage.type },
          body: selectedImage,
        });
        if (!response.ok) {
          toast.error('Profile details saved, but the picture upload failed', {
            description: await getApiError(response, 'Try uploading the picture again.'),
          });
          return;
        }
        setImage(`/api/account/avatar?v=${Date.now()}`);
      } else if (removeImage) {
        const response = await fetch('/api/account/avatar', { method: 'DELETE' });
        if (!response.ok) {
          toast.error('Profile details saved, but the picture could not be removed', {
            description: await getApiError(response, 'Try removing the picture again.'),
          });
          return;
        }
        setImage(null);
      }

      setSelectedImage(null);
      setRemoveImage(false);

      if (email.trim().toLowerCase() !== user.email.toLowerCase()) {
        const emailResult = await requestAccountEmailChangeAction(email);
        if (!emailResult.success) {
          toast.error('Profile details saved, but email verification could not be requested', {
            description: emailResult.error,
          });
          router.refresh();
          return;
        }

        if (emailResult.verificationRequired) {
          setEmailVerificationPending(true);
          toast.success('Profile saved. Verify your new email address to complete the change.');
        } else {
          toast.success('Profile updated');
        }
      } else {
        setEmailVerificationPending(false);
        toast.success('Profile updated');
      }

      setEditing(false);
      router.refresh();
    } catch (error) {
      toast.error('Unable to save profile', {
        description: error instanceof Error ? error.message : 'Please try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {editing ? (
        <form onSubmit={saveProfile} className="space-y-6">
      <section className="fintech-card overflow-hidden">
        <div className="border-b border-[var(--border)] px-5 py-5 sm:px-7">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-500/20 bg-indigo-500/10 text-indigo-500">
              <UserRound className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-semibold text-[var(--foreground)]">Personal information</h2>
              <p className="text-sm text-[var(--muted-text)]">Your details are private to your account.</p>
            </div>
          </div>
        </div>

        <div className="space-y-6 p-5 sm:p-7">
          <div className="flex flex-col gap-4 border-b border-[var(--border)] pb-6 sm:flex-row sm:items-center">
            <Avatar className="h-20 w-20 border-2 border-[var(--border)]">
              {displayImage && <AvatarImage src={displayImage} alt={`${name} profile picture`} />}
              <AvatarFallback className="bg-indigo-500/15 text-xl font-bold text-indigo-600 dark:text-sky-200">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-wrap gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                className="hidden"
                onChange={(event) => {
                  handleImageSelection(event.currentTarget.files?.[0]);
                  event.currentTarget.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 text-sm font-semibold text-sky-600 transition hover:bg-sky-500/15 dark:text-sky-300"
              >
                <Camera className="h-4 w-4" />
                {image || selectedImage ? 'Change picture' : 'Add picture'}
              </button>
              {(image || selectedImage) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedImage(null);
                    setRemoveImage(Boolean(user.image));
                  }}
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--border)] px-3 text-sm font-medium text-[var(--muted-text)] transition hover:text-rose-500"
                >
                  <X className="h-4 w-4" />
                  Remove
                </button>
              )}
              <p className="basis-full text-xs text-[var(--muted-text)]">
                JPG, PNG, or WebP · maximum 5 MB
              </p>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
                Full Name
              </span>
              <input
                className={INPUT_CLASS}
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                minLength={2}
                maxLength={80}
                autoComplete="name"
                required
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
                Email Address
              </span>
              <span className="relative block">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-text)]" />
                <input
                  className={`${INPUT_CLASS} pl-9`}
                  type="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setEmailVerificationPending(false);
                  }}
                  maxLength={254}
                  autoComplete="email"
                  required
                />
              </span>
              <span className="block text-xs text-[var(--muted-text)]">
                Email changes only take effect after verification.
              </span>
              {emailVerificationPending && (
                <span className="block text-xs font-medium text-amber-500">
                  Verification requested for {email}. Your current login email remains unchanged until verified.
                </span>
              )}
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
                Date of Birth
              </span>
              <input
                className={INPUT_CLASS}
                type="date"
                value={dateOfBirth}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(event) => setDateOfBirth(event.target.value)}
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
                Gender
              </span>
              <select
                className={INPUT_CLASS}
                value={gender}
                onChange={(event) => setGender(event.target.value)}
              >
                <option value="">Select an option</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="non_binary">Non-binary</option>
                <option value="other">Other</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
                Marital Status
              </span>
              <select
                className={INPUT_CLASS}
                value={maritalStatus}
                onChange={(event) => setMaritalStatus(event.target.value)}
              >
                <option value="">Select an option</option>
                <option value="single">Single</option>
                <option value="married">Married</option>
                <option value="divorced">Divorced</option>
                <option value="widowed">Widowed</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
                Occupation
              </span>
              <input
                className={INPUT_CLASS}
                type="text"
                value={occupation}
                onChange={(event) => setOccupation(event.target.value)}
                maxLength={80}
                autoComplete="organization-title"
                placeholder="Optional"
              />
            </label>

            <label className="space-y-1.5 sm:col-span-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
                Annual Income Range
              </span>
              <select
                className={INPUT_CLASS}
                value={incomeRange}
                onChange={(event) => setIncomeRange(event.target.value)}
              >
                <option value="">Select an option</option>
                <option value="under_5_lakh">Under ₹5 lakh</option>
                <option value="5_to_10_lakh">₹5 lakh – ₹10 lakh</option>
                <option value="10_to_25_lakh">₹10 lakh – ₹25 lakh</option>
                <option value="25_to_50_lakh">₹25 lakh – ₹50 lakh</option>
                <option value="over_50_lakh">Over ₹50 lakh</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </select>
              <span className="block text-xs text-[var(--muted-text)]">
                Optional. Used only for your account profile.
              </span>
            </label>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-[var(--border)] pt-5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={cancelChanges}
              disabled={saving}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[var(--border)] px-4 text-sm font-semibold text-[var(--foreground)] transition hover:bg-[var(--accent)] disabled:opacity-50"
            >
              <X className="h-4 w-4" />
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#FF2442] hover:bg-[#E01E3A] px-5 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_18px_-6px_rgba(255,36,66,0.55)] disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </section>
        </form>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-xl shadow-slate-950/10">
          <div className="relative overflow-hidden border-b border-[var(--border)] bg-gradient-to-br from-indigo-500/15 via-sky-500/10 to-transparent px-5 py-6 sm:px-8 sm:py-8">
            <div
              aria-hidden="true"
              className="absolute -right-10 -top-20 h-56 w-56 rounded-full bg-indigo-400/10 blur-3xl"
            />
            <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-4 sm:gap-5">
                <div className="shrink-0 rounded-full bg-gradient-to-br from-indigo-500 to-sky-400 p-[3px] shadow-lg shadow-indigo-950/25">
                  <Avatar className="h-[76px] w-[76px] border-2 border-[var(--card)] sm:h-[88px] sm:w-[88px]">
                    {image && <AvatarImage src={image} alt={`${name} profile picture`} />}
                    <AvatarFallback className="bg-indigo-500/15 text-xl font-bold text-indigo-600 dark:text-sky-200">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600 dark:text-sky-300">
                    Personal profile
                  </p>
                  <h2 className="mt-1 truncate text-xl font-bold text-[var(--foreground)] sm:text-2xl">
                    {name || '—'}
                  </h2>
                  <p className="mt-1 flex min-w-0 items-center gap-2 truncate text-sm text-[var(--muted-text)]">
                    <Mail className="h-4 w-4 shrink-0" />
                    <span className="truncate">{user.email}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 self-start rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-4 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-500/15 dark:text-indigo-300 sm:self-center"
              >
                <Pencil className="h-4 w-4" />
                Edit Profile
              </button>
            </div>
          </div>
          <div className="p-5 sm:p-8">
            <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-[var(--foreground)]">
              <UserRound className="h-4 w-4 text-sky-500" />
              Profile details
            </div>
            <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {profileDetails.map(({ label, value }) => (
                <div
                  key={label}
                  className="min-w-0 rounded-xl border border-[var(--border)] bg-[var(--background)]/50 px-4 py-4"
                >
                  <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted-text)]">
                    {label}
                  </dt>
                  <dd className="mt-2 break-words text-sm font-semibold text-[var(--foreground)]">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      )}

      {!editing && emailVerificationPending && (
        <p
          role="status"
          className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-200"
        >
          Verify the email sent to {email} to complete your email change. Your current email remains
          active until verification.
        </p>
      )}

      <section className="overflow-hidden rounded-xl border border-rose-500/30 bg-[var(--card)]">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-500">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-semibold text-rose-500">Danger Zone</h2>
              <p className="mt-1 text-sm text-[var(--muted-text)]">
                Permanently delete your account and personal EquityWars data.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 text-sm font-bold text-rose-500 transition hover:bg-rose-500/15 sm:self-auto"
          >
            <Trash2 className="h-4 w-4" />
            Delete Account
          </button>
        </div>
      </section>

      {deleteOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deletingAccount) setDeleteOpen(false);
          }}
        >
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              if (!deleteConfirmed) {
                toast.error('Confirm that you understand this action is permanent.');
                return;
              }

              setDeletingAccount(true);
              try {
                const result = await deleteAccountAction(deletePassword);
                if (!result.success) {
                  toast.error('Account deletion failed', { description: result.error });
                  return;
                }
                toast.success('Your EquityWars account has been deleted.');
                router.replace('/sign-in?accountDeleted=1');
                router.refresh();
              } catch (error) {
                toast.error('Account deletion failed', {
                  description: error instanceof Error ? error.message : 'Please try again.',
                });
              } finally {
                setDeletingAccount(false);
              }
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            className="w-full max-w-lg space-y-5 rounded-2xl border border-rose-500/35 bg-[var(--card)] p-5 shadow-2xl shadow-black/50 sm:p-7"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-1 h-5 w-5 shrink-0 text-rose-500" />
              <div>
                <h2 id="delete-account-title" className="font-bold text-[var(--foreground)]">
                  Permanently delete your account?
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-[var(--muted-text)]">
                  This removes your account, profile picture, watchlist, portfolio, and alerts. This
                  action cannot be undone.
                </p>
              </div>
            </div>
            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-[var(--foreground)]">Confirm your password</span>
              <input
                type="password"
                value={deletePassword}
                onChange={(event) => setDeletePassword(event.target.value)}
                autoComplete="current-password"
                placeholder="Required for password-based accounts"
                className={INPUT_CLASS}
              />
              <span className="block text-xs text-[var(--muted-text)]">
                Social sign-in accounts can leave this blank if the session was recently authenticated.
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-rose-500/20 bg-rose-500/5 p-3 text-sm text-[var(--foreground)]">
              <input
                type="checkbox"
                checked={deleteConfirmed}
                onChange={(event) => setDeleteConfirmed(event.target.checked)}
                className="mt-0.5 accent-rose-500"
              />
              <span>I understand that this permanently deletes my account and personal data.</span>
            </label>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setDeleteOpen(false)}
                className="h-10 rounded-lg border border-[var(--border)] px-4 text-sm font-semibold text-[var(--foreground)] transition hover:bg-[var(--accent)] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deletingAccount || !deleteConfirmed}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 text-sm font-bold text-white transition hover:bg-rose-500 disabled:opacity-50"
              >
                {deletingAccount ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                {deletingAccount ? 'Deleting account...' : 'Permanently Delete'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
