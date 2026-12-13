import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, isOfflineFirestoreError, OperationType } from '../firebase';
import {
  type AdminRecord,
  CATEGORY_META,
  FIELD_LIMITS,
  isBootstrappedAdminEmail,
  type Notice,
  type NoticeFormInput,
  type NoticeMedia,
  type NoticeStatus,
  PRIMARY_ADMIN_EMAIL,
  type UserProfile,
  type UserRole,
} from '../types';

async function withOfflineRetry<T>(fn: () => Promise<T>, attempts = 2): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (!isOfflineFirestoreError(err) || i === attempts - 1) {
        throw err;
      }
      await new Promise((res) => setTimeout(res, 900));
    }
  }
  throw lastErr;
}

function clampText(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function sortNoticesByPinnedAndDate(items: Notice[]): Notice[] {
  return [...items].sort((a, b) => {
    if (a.isPinned !== b.isPinned) {
      return a.isPinned ? -1 : 1;
    }
    const aMs = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
    const bMs = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
    return bMs - aMs;
  });
}

function sortNoticesByDateDesc(items: Notice[]): Notice[] {
  return [...items].sort((a, b) => {
    const aMs = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
    const bMs = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
    return bMs - aMs;
  });
}

function resolveNoticeTextWithDefaults(input: NoticeFormInput, hasImage: boolean) {
  const catLabel = CATEGORY_META[input.category]?.label || 'اطلاعیه عمومی';
  const rawTitle = clampText(input.title, FIELD_LIMITS.titleMax);
  const rawSummary = clampText(input.summary, FIELD_LIMITS.summaryMax);
  const rawBody = clampText(input.body, FIELD_LIMITS.bodyMax);

  const title =
    rawTitle.length >= FIELD_LIMITS.titleMin
      ? rawTitle
      : hasImage
        ? `${catLabel} (تصویری)`
        : catLabel;

  const summary =
    rawSummary.length >= FIELD_LIMITS.summaryMin
      ? rawSummary
      : rawTitle.length >= FIELD_LIMITS.summaryMin
        ? rawTitle
        : hasImage
          ? 'اطلاعیه به صورت تصویر بارگذاری شده است.'
          : 'برای مشاهده جزئیات کامل اطلاعیه کلیک کنید.';

  const body =
    rawBody.length >= FIELD_LIMITS.bodyMin
      ? rawBody
      : rawSummary.length >= FIELD_LIMITS.bodyMin
        ? rawSummary
        : hasImage
          ? 'متن این اطلاعیه در تصویر پیوست درج شده است.'
          : title;

  return { title, summary, body };
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  if (!FIELD_LIMITS.idPattern.test(uid)) return null;
  const path = `users/${uid}`;
  try {
    const snap = await withOfflineRetry(() => getDoc(doc(db, 'users', uid)));
    if (!snap.exists()) return null;
    const raw = snap.data() as Partial<UserProfile>;
    const inferredRole: UserRole =
      raw.role === 'admin' || isBootstrappedAdminEmail(raw.email) ? 'admin' : 'user';
    return {
      uid: raw.uid || uid,
      displayName: raw.displayName || 'کاربر تابلو',
      organization: raw.organization || '',
      phone: raw.phone || '',
      bio: raw.bio || '',
      email: raw.email || '',
      role: inferredRole,
      createdAt: raw.createdAt!,
      updatedAt: raw.updatedAt!,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createUserProfile(
  uid: string,
  email: string,
  displayName: string,
  organization = '',
  phone = '',
  bio = '',
  emailVerified = false
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const cleanName = clampText(displayName || 'کاربر تابلو', FIELD_LIMITS.displayNameMax);
  const safeName = cleanName.length >= 2 ? cleanName : 'کاربر تابلو';
  const cleanOrg = clampText(organization, FIELD_LIMITS.organizationMax);
  const cleanPhone = clampText(phone, FIELD_LIMITS.phoneMax);
  const cleanBio = clampText(bio, FIELD_LIMITS.bioMax);
  const cleanEmail = clampText(email, 150);
  const isPrimary = emailVerified && isBootstrappedAdminEmail(cleanEmail);
  const role: UserRole = isPrimary ? 'admin' : 'user';

  try {
    await setDoc(doc(db, 'users', uid), {
      uid,
      displayName: safeName,
      organization: cleanOrg,
      phone: cleanPhone,
      bio: cleanBio,
      email: cleanEmail,
      role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (isPrimary) {
      await ensureAdminBootstrapInDb(uid, cleanEmail).catch(() => {});
    }
    const created = await getDoc(doc(db, 'users', uid));
    return created.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  displayName: string,
  organization: string,
  phone: string,
  bio: string,
  role: UserRole = 'user'
): Promise<void> {
  const path = `users/${uid}`;
  const cleanName = clampText(displayName, FIELD_LIMITS.displayNameMax);
  const cleanOrg = clampText(organization, FIELD_LIMITS.organizationMax);
  const cleanPhone = clampText(phone, FIELD_LIMITS.phoneMax);
  const cleanBio = clampText(bio, FIELD_LIMITS.bioMax);

  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: cleanName,
      organization: cleanOrg,
      phone: cleanPhone,
      bio: cleanBio,
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function ensureAdminBootstrapInDb(
  uid: string,
  email: string
): Promise<void> {
  if (!FIELD_LIMITS.idPattern.test(uid) || !isBootstrappedAdminEmail(email)) return;
  const normalizedEmail = clampText(email.toLowerCase(), 150);
  const desiredAdminRole =
    normalizedEmail === PRIMARY_ADMIN_EMAIL.toLowerCase() ? 'super_admin' : 'admin';

  try {
    const adminRef = doc(db, 'admins', uid);
    const adminSnap = await getDoc(adminRef);
    if (!adminSnap.exists()) {
      await setDoc(adminRef, {
        uid,
        email: normalizedEmail,
        role: desiredAdminRole,
        addedBy: uid,
        createdAt: serverTimestamp(),
      });
    } else {
      const data = adminSnap.data() as Partial<AdminRecord>;
      if (data.role !== desiredAdminRole) {
        await updateDoc(adminRef, { role: desiredAdminRole });
      }
    }

    const userRef = doc(db, 'users', uid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      const userData = userSnap.data() as Partial<UserProfile>;
      if (userData.role !== 'admin') {
        await updateDoc(userRef, {
          role: 'admin',
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch {
    // Non-fatal if bootstrap sync hits transient offline state
  }
}

export async function checkIsAdmin(
  uid: string,
  email?: string | null,
  emailVerified = false
): Promise<boolean> {
  if (emailVerified && isBootstrappedAdminEmail(email)) {
    return true;
  }
  if (!FIELD_LIMITS.idPattern.test(uid)) return false;
  const path = `admins/${uid}`;
  try {
    const snap = await withOfflineRetry(() => getDoc(doc(db, 'admins', uid)));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

function normalizeNotice(raw: Partial<Notice>): Notice {
  return {
    ...(raw as Notice),
    hasImage: Boolean(raw.hasImage),
  };
}

export async function fetchApprovedNotices(): Promise<Notice[]> {
  const path = 'notices';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'approved'),
      limit(60)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => normalizeNotice(d.data() as Partial<Notice>));
    return sortNoticesByPinnedAndDate(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMyNotices(uid: string): Promise<Notice[]> {
  const path = 'notices';
  try {
    const q = query(
      collection(db, path),
      where('authorId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => normalizeNotice(d.data() as Partial<Notice>));
    return sortNoticesByDateDesc(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllNoticesForAdmin(): Promise<Notice[]> {
  const path = 'notices';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeNotice(d.data() as Partial<Notice>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchNoticeById(noticeId: string): Promise<Notice | null> {
  if (!FIELD_LIMITS.idPattern.test(noticeId) || noticeId.length < 1 || noticeId.length > 128) {
    return null;
  }
  const path = `notices/${noticeId}`;
  try {
    const snap = await getDoc(doc(db, 'notices', noticeId));
    if (!snap.exists()) return null;
    return normalizeNotice(snap.data() as Partial<Notice>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchNoticeMedia(noticeId: string): Promise<string | null> {
  if (!FIELD_LIMITS.idPattern.test(noticeId) || noticeId.length < 1) return null;
  const path = `noticeMedia/${noticeId}`;
  try {
    const snap = await getDoc(doc(db, 'noticeMedia', noticeId));
    if (!snap.exists()) return null;
    const data = snap.data() as NoticeMedia;
    return data.dataUrl || null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createNotice(
  input: NoticeFormInput,
  profile: UserProfile,
  publishDirectly: boolean
): Promise<Notice> {
  const hasImage = Boolean(input.imageDataUrl);
  const { title, summary, body } = resolveNoticeTextWithDefaults(input, hasImage);

  try {
    const allocatedId = await runTransaction(db, async (tx) => {
      const counterRef = doc(db, 'counters', 'notices');
      const counterSnap = await tx.get(counterRef);
      const currentLast = counterSnap.exists()
        ? Number((counterSnap.data() as { lastNumber?: number }).lastNumber || 0)
        : 0;

      const nextNum = currentLast >= 1 ? currentLast + 1 : 1;
      const id = String(nextNum);

      tx.set(counterRef, {
        lastNumber: nextNum,
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'notices', id), {
        id,
        title,
        summary,
        body,
        category: input.category,
        location: clampText(input.location, FIELD_LIMITS.locationMax),
        eventDate: clampText(input.eventDate, FIELD_LIMITS.eventDateMax),
        contactInfo: clampText(input.contactInfo, FIELD_LIMITS.contactInfoMax),
        hasImage,
        authorId: profile.uid,
        authorName: clampText(profile.displayName, FIELD_LIMITS.displayNameMax),
        authorOrg: clampText(profile.organization, FIELD_LIMITS.organizationMax),
        status: (publishDirectly ? 'approved' : 'pending') as NoticeStatus,
        adminNote: '',
        isPinned: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return id;
    });

    if (hasImage && input.imageDataUrl) {
      await setDoc(doc(db, 'noticeMedia', allocatedId), {
        id: allocatedId,
        noticeId: allocatedId,
        authorId: profile.uid,
        dataUrl: input.imageDataUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const snap = await getDoc(doc(db, 'notices', allocatedId));
    return normalizeNotice(snap.data() as Partial<Notice>);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'notices');
  }
}

export async function updateNoticeByAuthor(
  notice: Notice,
  input: NoticeFormInput,
  isAdminUser: boolean
): Promise<void> {
  const path = `notices/${notice.id}`;
  const hasNewImage = Boolean(input.imageDataUrl);
  const keepExistingImage = notice.hasImage && !input.removeExistingImage;
  const finalHasImage = hasNewImage || keepExistingImage;

  const { title, summary, body } = resolveNoticeTextWithDefaults(input, finalHasImage);

  try {
    await updateDoc(doc(db, 'notices', notice.id), {
      title,
      summary,
      body,
      category: input.category,
      location: clampText(input.location, FIELD_LIMITS.locationMax),
      eventDate: clampText(input.eventDate, FIELD_LIMITS.eventDateMax),
      contactInfo: clampText(input.contactInfo, FIELD_LIMITS.contactInfoMax),
      hasImage: finalHasImage,
      ...(isAdminUser
        ? {}
        : {
            status: 'pending',
            adminNote: '',
            isPinned: false,
          }),
      updatedAt: serverTimestamp(),
    });

    if (hasNewImage && input.imageDataUrl) {
      const mediaRef = doc(db, 'noticeMedia', notice.id);
      const existingMedia = await getDoc(mediaRef);
      if (existingMedia.exists()) {
        await updateDoc(mediaRef, {
          dataUrl: input.imageDataUrl,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(mediaRef, {
          id: notice.id,
          noticeId: notice.id,
          authorId: notice.authorId,
          dataUrl: input.imageDataUrl,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } else if (input.removeExistingImage && notice.hasImage) {
      await deleteDoc(doc(db, 'noticeMedia', notice.id)).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function moderateNotice(
  noticeId: string,
  status: NoticeStatus,
  adminNote: string,
  isPinned: boolean
): Promise<void> {
  const path = `notices/${noticeId}`;
  try {
    await updateDoc(doc(db, 'notices', noticeId), {
      status,
      adminNote: clampText(adminNote, FIELD_LIMITS.adminNoteMax),
      isPinned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeNotice(noticeId: string, hasImage = false): Promise<void> {
  const path = `notices/${noticeId}`;
  try {
    if (hasImage) {
      await deleteDoc(doc(db, 'noticeMedia', noticeId)).catch(() => {});
    }
    await deleteDoc(doc(db, 'notices', noticeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllUsersForAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => {
      const raw = d.data() as Partial<UserProfile>;
      const role: UserRole =
        raw.role === 'admin' || isBootstrappedAdminEmail(raw.email) ? 'admin' : 'user';
      return {
        uid: raw.uid || d.id,
        displayName: raw.displayName || 'کاربر تابلو',
        organization: raw.organization || '',
        phone: raw.phone || '',
        bio: raw.bio || '',
        email: raw.email || '',
        role,
        createdAt: raw.createdAt!,
        updatedAt: raw.updatedAt!,
      };
    });
    return list.sort((a, b) => {
      if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
      const aMs = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
      const bMs = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
      return bMs - aMs;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function setUserAdminRole(
  targetUser: UserProfile,
  makeAdmin: boolean,
  actorUid: string
): Promise<void> {
  const path = `users/${targetUser.uid}`;
  try {
    const batch = writeBatch(db);
    const nextRole: UserRole = makeAdmin ? 'admin' : 'user';
    batch.update(doc(db, 'users', targetUser.uid), {
      role: nextRole,
      updatedAt: serverTimestamp(),
    });

    const adminRef = doc(db, 'admins', targetUser.uid);
    if (makeAdmin) {
      batch.set(adminRef, {
        uid: targetUser.uid,
        email: clampText(targetUser.email, 150),
        role:
          targetUser.email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase()
            ? 'super_admin'
            : 'admin',
        addedBy: actorUid,
        createdAt: serverTimestamp(),
      });
    } else {
      batch.delete(adminRef);
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAdminRecords(): Promise<AdminRecord[]> {
  const path = 'admins';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const raw = d.data() as Partial<AdminRecord>;
      return {
        uid: raw.uid || d.id,
        email: raw.email || '',
        role: raw.role === 'super_admin' ? 'super_admin' : 'admin',
        addedBy: raw.addedBy || '',
        createdAt: raw.createdAt!,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addAdminRecord(
  targetUid: string,
  targetEmail: string,
  addedByUid: string
): Promise<void> {
  const cleanUid = clampText(targetUid, 128);
  const cleanEmail = clampText(targetEmail, 150);
  const path = `admins/${cleanUid}`;
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      uid: cleanUid,
      email: cleanEmail,
      role:
        cleanEmail.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase()
          ? 'super_admin'
          : 'admin',
      addedBy: addedByUid,
      createdAt: serverTimestamp(),
    });

    const userRef = doc(db, 'users', cleanUid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      await updateDoc(userRef, {
        role: 'admin',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAdminRecord(targetUid: string): Promise<void> {
  const path = `admins/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'admins', targetUid));
    const userRef = doc(db, 'users', targetUid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      await updateDoc(userRef, {
        role: 'user',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleNotices(profile: UserProfile): Promise<void> {
  const samples: Array<{
    title: string;
    summary: string;
    body: string;
    category: Notice['category'];
    location: string;
    eventDate: string;
    contactInfo: string;
    status: NoticeStatus;
    isPinned: boolean;
  }> = [
    {
      title: 'راه‌اندازی سامانه هوشمند اطلاع‌رسانی و کیوآر کد تابلو',
      summary: 'از این پس تمامی اطلاعیه‌های رسمی پس از تایید مدیریت، با لینک اختصاصی و کد QR قابل اسکن منتشر می‌شوند.',
      body: 'کاربران گرامی می‌توانند اطلاعیه‌های خود را به صورت متنی یا تصویری ثبت کنند.\n\nپس از بررسی و تایید توسط مدیر سامانه، صفحه اختصاصی هر اطلاعیه فعال شده و می‌توانید تصویر آماده چاپ کیوآر کد آن را دانلود کرده و در فضاهای فیزیکی یا شبکه‌های اجتماعی به اشتراک بگذارید.',
      category: 'general',
      location: 'پلتفرم آنلاین تابلو',
      eventDate: 'همه‌روزه · شبانه‌روزی',
      contactInfo: 'https://tablo.example.ir',
      status: 'approved',
      isPinned: true,
    },
    {
      title: 'رویداد تخصصی طراحی محصول و تجربه کاربری موبایل',
      summary: 'کارگاه عملی طراحی رابط‌های موبایلی مدرن با حضور طراحان محصول، ویژه دانشجویان و علاقه‌مندان.',
      body: 'در این رویداد یک‌روزه، اصول طراحی موبایل‌محور، تایپوگرافی استاندارد فارسی و ساخت تجربه کاربری سریع و دسترس‌پذیر به صورت عملی بررسی می‌شود.\n\nظرفیت سالن محدود است و شرکت‌کنندگان با اسکن کد QR همین اطلاعیه می‌توانند به اطلاعات کامل مکان و زمان دسترسی داشته باشند.',
      category: 'event',
      location: 'تهران، مرکز همایش‌های نوآوری، سالن ۲',
      eventDate: 'پنج‌شنبه ۲۷ آذر · ساعت ۱۵ تا ۱۹',
      contactInfo: '09120001234',
      status: 'approved',
      isPinned: false,
    },
    {
      title: 'اطلاعیه زمان‌بندی تعمیرات دوره‌ای شبکه و دسترسی',
      summary: 'به‌روزرسانی زیرساخت سرورهای اصلی بامداد جمعه بین ساعت ۲ تا ۴ انجام خواهد شد.',
      body: 'به اطلاع همکاران و کاربران محترم می‌رساند جهت ارتقای پایداری و سرعت پاسخ‌گویی، عملیات به‌روزرسانی زیرساخت در بازه کم‌ترافیک بامداد جمعه انجام می‌شود.\n\nدر طول این بازه ممکن است دسترسی موقت با اختلال کوتاه‌مدت همراه باشد.',
      category: 'urgent',
      location: 'مرکز داده مرکزی',
      eventDate: 'جمعه ۲۸ آذر · ساعت ۰۲:۰۰ الی ۰۴:۰۰',
      contactInfo: 'support@tablo.example.ir',
      status: 'approved',
      isPinned: false,
    },
    {
      title: 'دوره آموزشی اصول برنامه‌نویسی وب و تایپ‌اسکریپت',
      summary: 'ثبت‌نام ترم زمستان کلاس‌های پروژه محور ویژه علاقه‌مندان توسعه وب آغاز شد.',
      body: 'این اطلاعیه به عنوان نمونه در صف تایید مدیر ثبت شده است تا بتوانید فرآیند بررسی، تایید یا رد اطلاعیه در پنل مدیریت را آزمایش کنید.',
      category: 'education',
      location: 'آموزشگاه فناوری اطلاعات، طبقه سوم',
      eventDate: 'شروع از ۵ دی‌ماه',
      contactInfo: '02188001122',
      status: 'pending',
      isPinned: false,
    },
  ];

  try {
    await runTransaction(db, async (tx) => {
      const counterRef = doc(db, 'counters', 'notices');
      const counterSnap = await tx.get(counterRef);
      const currentLast = counterSnap.exists()
        ? Number((counterSnap.data() as { lastNumber?: number }).lastNumber || 0)
        : 0;
      const startNum = currentLast >= 1 ? currentLast + 1 : 1;
      const finalLast = startNum + samples.length - 1;

      tx.set(counterRef, {
        lastNumber: finalLast,
        updatedAt: serverTimestamp(),
      });

      const assigned = samples.map((item, index) => ({
        id: String(startNum + index),
        item,
      }));

      for (const { id, item } of assigned) {
        tx.set(doc(db, 'notices', id), {
          id,
          title: item.title,
          summary: item.summary,
          body: item.body,
          category: item.category,
          location: item.location,
          eventDate: item.eventDate,
          contactInfo: item.contactInfo,
          hasImage: false,
          authorId: profile.uid,
          authorName: profile.displayName,
          authorOrg: profile.organization || 'مدیریت سامانه',
          status: item.status,
          adminNote: '',
          isPinned: item.isPinned,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'notices');
  }
}
