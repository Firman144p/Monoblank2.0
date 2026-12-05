import {
  CalendarEventItem,
  ClassroomAnnouncement,
  ClassroomCourse,
  ClassroomCourseWork,
  GmailMessageSummary,
  GoogleTaskItem,
} from '../types/workspace';
import { getTodayISO } from '../utils/formatters';

export interface GoogleWorkspaceSnapshot {
  events: CalendarEventItem[];
  tasks: GoogleTaskItem[];
  courses: ClassroomCourse[];
  announcements: ClassroomAnnouncement[];
  courseWork: ClassroomCourseWork[];
  emails: GmailMessageSummary[];
  isPreviewMode: boolean;
  warnings: string[];
}

export function getInitialPreviewWorkspaceData(): GoogleWorkspaceSnapshot {
  const today = getTodayISO();
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = tomorrowDate.toISOString().slice(0, 10);

  const inThreeDaysDate = new Date();
  inThreeDaysDate.setDate(inThreeDaysDate.getDate() + 3);
  const inThreeDays = inThreeDaysDate.toISOString().slice(0, 10);

  return {
    isPreviewMode: true,
    warnings: [],
    events: [
      {
        id: 'evt_preview_1',
        summary: 'Standup Mingguan Tim Produk',
        description: 'Review sprint berjalan dan sinkronisasi prioritas minggu ini.',
        location: 'Google Meet',
        start: `${today}T09:30:00`,
        end: `${today}T10:15:00`,
        allDay: false,
      },
      {
        id: 'evt_preview_2',
        summary: 'Kuliah / Sesi Sistem Terdistribusi',
        description: 'Pembahasan replikasi data & konsistensi eventual.',
        location: 'Ruang 304 / Hybrid',
        start: `${today}T13:30:00`,
        end: `${today}T15:00:00`,
        allDay: false,
      },
      {
        id: 'evt_preview_3',
        summary: 'Deep Work: Finalisasi Proposal Proyek',
        description: 'Blok fokus tanpa rapat untuk menyusun dokumen arsitektur.',
        location: 'Meja Kerja',
        start: `${today}T16:00:00`,
        end: `${today}T17:30:00`,
        allDay: false,
      },
      {
        id: 'evt_preview_4',
        summary: 'Evaluasi Anggaran & Tagihan Bulanan',
        description: 'Cek pengeluaran kategori rutin sebelum akhir pekan.',
        start: `${tomorrow}T10:00:00`,
        end: `${tomorrow}T10:30:00`,
        allDay: false,
      },
    ],
    tasks: [
      {
        id: 'tsk_preview_1',
        listId: '@default',
        title: 'Kirim ringkasan progres sprint ke pembimbing',
        notes: 'Lampirkan tautan repositori dan catatan pengujian.',
        due: today,
        status: 'needsAction',
      },
      {
        id: 'tsk_preview_2',
        listId: '@default',
        title: 'Perbarui daftar belanja kebutuhan bulanan',
        due: today,
        status: 'needsAction',
      },
      {
        id: 'tsk_preview_3',
        listId: '@default',
        title: 'Backup catatan arsitektur sistem ke Drive',
        due: tomorrow,
        status: 'completed',
      },
    ],
    courses: [
      { id: 'crs_1', name: 'Sistem Terdistribusi', section: 'Kelas A' },
      { id: 'crs_2', name: 'Rekayasa Perangkat Lunak Lanjut', section: 'Kelas B' },
      { id: 'crs_3', name: 'Interaksi Manusia & Komputer', section: 'Kelas A' },
    ],
    announcements: [
      {
        id: 'ann_1',
        courseId: 'crs_1',
        courseName: 'Sistem Terdistribusi',
        text: 'Slide pertemuan 9 tentang Raft Consensus sudah diunggah. Harap dibaca sebelum sesi diskusi minggu depan.',
        updateTime: `${today}T07:45:00Z`,
      },
      {
        id: 'ann_2',
        courseId: 'crs_2',
        courseName: 'Rekayasa Perangkat Lunak Lanjut',
        text: 'Presentasi prototipe kelompok dimajukan 30 menit pada jadwal hari Kamis. Pastikan demo berjalan offline.',
        updateTime: `${today}T06:15:00Z`,
      },
    ],
    courseWork: [
      {
        id: 'cw_1',
        courseId: 'crs_1',
        courseName: 'Sistem Terdistribusi',
        title: 'Tugas 4: Simulasi Sinkronisasi Offline-First',
        description: 'Implementasikan antrean mutasi lokal dengan resolusi konflik sederhana.',
        dueDate: tomorrow,
        dueTime: '23:59',
        convertedToTask: false,
      },
      {
        id: 'cw_2',
        courseId: 'crs_2',
        courseName: 'Rekayasa Perangkat Lunak Lanjut',
        title: 'Laporan Audit Arsitektur & Keamanan',
        description: 'Analisis rule akses data dan skema validasi payload.',
        dueDate: inThreeDays,
        dueTime: '17:00',
        convertedToTask: false,
      },
      {
        id: 'cw_3',
        courseId: 'crs_3',
        courseName: 'Interaksi Manusia & Komputer',
        title: 'Evaluasi Heuristik Antarmuka Mobile',
        description: 'Uji keterjangkauan zona ibu jari dan kontras teks pada layar 375px.',
        dueDate: inThreeDays,
        dueTime: '21:00',
        convertedToTask: false,
      },
    ],
    emails: [
      {
        id: 'msg_1',
        threadId: 'thr_1',
        from: 'Dr. Hendra Wijaya <hendra.w@kampus.ac.id>',
        subject: 'Re: Jadwal Bimbingan & Review Bab 3',
        snippet: 'Halo, untuk sesi bimbingan besok kita geser ke pukul 14.00 WIB di ruang lab. Mohon konfirmasi jika jadwalnya sesuai.',
        date: `${today}T08:12:00`,
        unread: true,
        important: true,
      },
      {
        id: 'msg_2',
        threadId: 'thr_2',
        from: 'Tim Desain Produk <design@studio.id>',
        subject: 'Umpan Balik Wireframe Monokrom v2',
        snippet: 'Sudah kami tinjau bagian navigasi mobile dan kontras tabel keuangan. Ada 2 catatan kecil untuk penyelarasan spasi.',
        date: `${today}T07:05:00`,
        unread: true,
        important: true,
      },
      {
        id: 'msg_3',
        threadId: 'thr_3',
        from: 'Layanan Internet & Cloud <billing@provider.id>',
        subject: 'Tagihan Periode November Siap Dibayar',
        snippet: 'Total tagihan bulan ini sebesar Rp 385.000 dengan jatuh tempo tanggal 25.',
        date: `${today}T05:30:00`,
        unread: false,
        important: true,
      },
    ],
  };
}

async function googleFetch<T>(url: string, accessToken: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Google API ${res.status}: ${text || res.statusText}`);
  }
  if (res.status === 204) {
    return {} as T;
  }
  return (await res.json()) as T;
}

function getHeader(headers: Array<{ name: string; value: string }> | undefined, name: string): string {
  if (!headers) return '';
  return headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function fetchAllGoogleWorkspace(accessToken: string): Promise<GoogleWorkspaceSnapshot> {
  const warnings: string[] = [];
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0).toISOString();
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

  // 1. Calendar
  let events: CalendarEventItem[] = [];
  try {
    const calUrl = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events');
    calUrl.searchParams.set('timeMin', startOfToday);
    calUrl.searchParams.set('timeMax', nextWeek);
    calUrl.searchParams.set('singleEvents', 'true');
    calUrl.searchParams.set('orderBy', 'startTime');
    calUrl.searchParams.set('maxResults', '25');
    const calData = await googleFetch<{
      items?: Array<{
        id: string;
        summary?: string;
        description?: string;
        location?: string;
        start?: { dateTime?: string; date?: string };
        end?: { dateTime?: string; date?: string };
      }>;
    }>(calUrl.toString(), accessToken);
    events = (calData.items || []).map((ev) => ({
      id: ev.id,
      summary: ev.summary || '(Tanpa judul)',
      description: ev.description,
      location: ev.location,
      start: ev.start?.dateTime || ev.start?.date || '',
      end: ev.end?.dateTime || ev.end?.date || '',
      allDay: !ev.start?.dateTime,
    }));
  } catch (err) {
    warnings.push(`Calendar: ${err instanceof Error ? err.message : 'Gagal memuat jadwal'}`);
  }

  // 2. Tasks
  let tasks: GoogleTaskItem[] = [];
  try {
    const tasksData = await googleFetch<{
      items?: Array<{
        id: string;
        title?: string;
        notes?: string;
        due?: string;
        status?: 'needsAction' | 'completed';
      }>;
    }>('https://tasks.googleapis.com/tasks/v1/lists/@default/tasks?showCompleted=true&showHidden=false&maxResults=40', accessToken);
    tasks = (tasksData.items || [])
      .filter((t) => (t.title || '').trim().length > 0)
      .map((t) => ({
        id: t.id,
        listId: '@default',
        title: t.title || '',
        notes: t.notes,
        due: t.due ? t.due.slice(0, 10) : undefined,
        status: t.status === 'completed' ? 'completed' : 'needsAction',
      }));
  } catch (err) {
    warnings.push(`Tasks: ${err instanceof Error ? err.message : 'Gagal memuat tugas'}`);
  }

  // 3. Classroom
  let courses: ClassroomCourse[] = [];
  const announcements: ClassroomAnnouncement[] = [];
  const courseWork: ClassroomCourseWork[] = [];
  try {
    const courseRes = await googleFetch<{
      courses?: Array<{ id: string; name: string; section?: string; alternateLink?: string }>;
    }>('https://classroom.googleapis.com/v1/courses?courseStates=ACTIVE&pageSize=8', accessToken);
    courses = courseRes.courses || [];

    await Promise.all(
      courses.slice(0, 5).map(async (course) => {
        try {
          const [annRes, cwRes] = await Promise.all([
            googleFetch<{
              announcements?: Array<{ id: string; text?: string; updateTime?: string }>;
            }>(`https://classroom.googleapis.com/v1/courses/${encodeURIComponent(course.id)}/announcements?pageSize=3`, accessToken),
            googleFetch<{
              courseWork?: Array<{
                id: string;
                title?: string;
                description?: string;
                dueDate?: { year: number; month: number; day: number };
                dueTime?: { hours?: number; minutes?: number };
                alternateLink?: string;
              }>;
            }>(`https://classroom.googleapis.com/v1/courses/${encodeURIComponent(course.id)}/courseWork?pageSize=5`, accessToken),
          ]);

          for (const ann of annRes.announcements || []) {
            announcements.push({
              id: ann.id,
              courseId: course.id,
              courseName: course.name,
              text: ann.text || '',
              updateTime: ann.updateTime || '',
            });
          }
          for (const cw of cwRes.courseWork || []) {
            const dueDate = cw.dueDate
              ? `${cw.dueDate.year}-${String(cw.dueDate.month).padStart(2, '0')}-${String(cw.dueDate.day).padStart(2, '0')}`
              : undefined;
            const dueTime = cw.dueTime
              ? `${String(cw.dueTime.hours ?? 23).padStart(2, '0')}:${String(cw.dueTime.minutes ?? 59).padStart(2, '0')}`
              : undefined;
            courseWork.push({
              id: cw.id,
              courseId: course.id,
              courseName: course.name,
              title: cw.title || 'Tugas Kelas',
              description: cw.description,
              dueDate,
              dueTime,
              alternateLink: cw.alternateLink,
            });
          }
        } catch {
          // Ignore individual course fetch restrictions
        }
      })
    );
  } catch (err) {
    warnings.push(`Classroom: ${err instanceof Error ? err.message : 'Gagal memuat Classroom'}`);
  }

  // 4. Gmail
  const emails: GmailMessageSummary[] = [];
  try {
    const listRes = await googleFetch<{ messages?: Array<{ id: string; threadId: string }> }>(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages?q=is:unread OR is:important&maxResults=8',
      accessToken
    );
    const msgRefs = listRes.messages || [];
    await Promise.all(
      msgRefs.slice(0, 6).map(async (ref) => {
        try {
          const detail = await googleFetch<{
            id: string;
            threadId: string;
            snippet?: string;
            labelIds?: string[];
            payload?: { headers?: Array<{ name: string; value: string }> };
          }>(
            `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
            accessToken
          );
          const headers = detail.payload?.headers;
          emails.push({
            id: detail.id,
            threadId: detail.threadId,
            from: getHeader(headers, 'From') || 'Pengirim',
            subject: getHeader(headers, 'Subject') || '(Tanpa subjek)',
            snippet: detail.snippet || '',
            date: getHeader(headers, 'Date') || '',
            unread: detail.labelIds?.includes('UNREAD') ?? false,
            important: detail.labelIds?.includes('IMPORTANT') ?? false,
          });
        } catch {
          // Skip failed message metadata
        }
      })
    );
  } catch (err) {
    warnings.push(`Gmail: ${err instanceof Error ? err.message : 'Gagal memuat Gmail'}`);
  }

  return {
    events,
    tasks,
    courses,
    announcements,
    courseWork,
    emails,
    isPreviewMode: false,
    warnings,
  };
}

// --- Live Mutations (called after explicit user confirmation when modifying/deleting) ---
export async function createLiveCalendarEvent(
  accessToken: string,
  payload: { summary: string; description?: string; date: string; startTime: string; endTime: string }
): Promise<CalendarEventItem> {
  const tzOffset = -new Date().getTimezoneOffset();
  const sign = tzOffset >= 0 ? '+' : '-';
  const absH = String(Math.floor(Math.abs(tzOffset) / 60)).padStart(2, '0');
  const absM = String(Math.abs(tzOffset) % 60).padStart(2, '0');
  const tzSuffix = `${sign}${absH}:${absM}`;

  const body = {
    summary: payload.summary,
    description: payload.description || undefined,
    start: { dateTime: `${payload.date}T${payload.startTime}:00${tzSuffix}` },
    end: { dateTime: `${payload.date}T${payload.endTime}:00${tzSuffix}` },
  };
  const created = await googleFetch<{
    id: string;
    summary: string;
    description?: string;
    start: { dateTime?: string; date?: string };
    end: { dateTime?: string; date?: string };
  }>('https://www.googleapis.com/calendar/v3/calendars/primary/events', accessToken, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return {
    id: created.id,
    summary: created.summary,
    description: created.description,
    start: created.start.dateTime || created.start.date || '',
    end: created.end.dateTime || created.end.date || '',
    allDay: false,
  };
}

export async function updateLiveCalendarEvent(
  accessToken: string,
  eventId: string,
  payload: { summary: string; description?: string; date: string; startTime: string; endTime: string }
): Promise<CalendarEventItem> {
  const tzOffset = -new Date().getTimezoneOffset();
  const sign = tzOffset >= 0 ? '+' : '-';
  const absH = String(Math.floor(Math.abs(tzOffset) / 60)).padStart(2, '0');
  const absM = String(Math.abs(tzOffset) % 60).padStart(2, '0');
  const tzSuffix = `${sign}${absH}:${absM}`;

  const updated = await googleFetch<{
    id: string;
    summary: string;
    description?: string;
    start: { dateTime?: string; date?: string };
    end: { dateTime?: string; date?: string };
  }>(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`, accessToken, {
    method: 'PATCH',
    body: JSON.stringify({
      summary: payload.summary,
      description: payload.description || '',
      start: { dateTime: `${payload.date}T${payload.startTime}:00${tzSuffix}` },
      end: { dateTime: `${payload.date}T${payload.endTime}:00${tzSuffix}` },
    }),
  });
  return {
    id: updated.id,
    summary: updated.summary,
    description: updated.description,
    start: updated.start.dateTime || updated.start.date || '',
    end: updated.end.dateTime || updated.end.date || '',
    allDay: false,
  };
}

export async function deleteLiveCalendarEvent(accessToken: string, eventId: string): Promise<void> {
  await googleFetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`, accessToken, {
    method: 'DELETE',
  });
}

export async function createLiveTask(
  accessToken: string,
  payload: { title: string; notes?: string; due?: string }
): Promise<GoogleTaskItem> {
  const created = await googleFetch<{
    id: string;
    title: string;
    notes?: string;
    due?: string;
    status: 'needsAction' | 'completed';
  }>('https://tasks.googleapis.com/tasks/v1/lists/@default/tasks', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      title: payload.title,
      notes: payload.notes || undefined,
      due: payload.due ? `${payload.due}T00:00:00.000Z` : undefined,
    }),
  });
  return {
    id: created.id,
    listId: '@default',
    title: created.title,
    notes: created.notes,
    due: created.due ? created.due.slice(0, 10) : payload.due,
    status: created.status,
  };
}

export async function toggleLiveTask(
  accessToken: string,
  taskId: string,
  completed: boolean
): Promise<void> {
  await googleFetch(`https://tasks.googleapis.com/tasks/v1/lists/@default/tasks/${encodeURIComponent(taskId)}`, accessToken, {
    method: 'PATCH',
    body: JSON.stringify({
      status: completed ? 'completed' : 'needsAction',
    }),
  });
}

export async function deleteLiveTask(accessToken: string, taskId: string): Promise<void> {
  await googleFetch(`https://tasks.googleapis.com/tasks/v1/lists/@default/tasks/${encodeURIComponent(taskId)}`, accessToken, {
    method: 'DELETE',
  });
}

export function sanitizeMimeHeaderValue(input: string): string {
  return input.replace(/[\r\n\u0000-\u001f]+/g, ' ').trim();
}

export async function createLiveGmailDraft(
  accessToken: string,
  payload: { to: string; subject: string; body: string; threadId?: string }
): Promise<{ id: string }> {
  const safeTo = sanitizeMimeHeaderValue(payload.to);
  const safeSubject = sanitizeMimeHeaderValue(payload.subject);
  if (!safeTo) {
    throw new Error('Alamat penerima email tidak boleh kosong.');
  }

  const mime = [
    `To: ${safeTo}`,
    `Subject: ${safeSubject}`,
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    payload.body,
  ].join('\r\n');

  const raw = toBase64Url(mime);
  return googleFetch<{ id: string }>('https://gmail.googleapis.com/gmail/v1/users/me/drafts', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      message: {
        raw,
        ...(payload.threadId ? { threadId: payload.threadId } : {}),
      },
    }),
  });
}
