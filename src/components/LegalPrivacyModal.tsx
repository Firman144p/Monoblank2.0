import React, { useState } from 'react';
import { Download, FileText, ShieldCheck, Trash2, X } from 'lucide-react';

export type LegalTab = 'privacy' | 'terms' | 'storage' | 'data';

interface LegalPrivacyModalProps {
  open: boolean;
  initialTab?: LegalTab;
  isAuthenticated: boolean;
  userEmail?: string | null;
  onClose: () => void;
  onExportData: () => void;
  onDeleteAccountAndData: () => Promise<void>;
}

export const LegalPrivacyModal: React.FC<LegalPrivacyModalProps> = ({
  open,
  initialTab = 'privacy',
  isAuthenticated,
  userEmail,
  onClose,
  onExportData,
  onDeleteAccountAndData,
}) => {
  const [tab, setTab] = useState<LegalTab>(initialTab);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setTab(initialTab);
      setConfirmText('');
      setDeleteError(null);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const canDelete = isAuthenticated && confirmText.trim().toUpperCase() === 'HAPUS';

  const handleDelete = async () => {
    if (!canDelete || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDeleteAccountAndData();
      onClose();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Gagal menghapus akun dan data.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md glass-overlay-fade flex items-center justify-center p-3 pb-16 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Privasi, Ketentuan, dan Kelola Data MonoDesk"
    >
      <div className="w-full max-w-2xl max-h-[85dvh] glass-modal rounded-[14px] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b glass-divider flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#FAFAFA]" />
            <h2 className="text-sm font-semibold text-[#FAFAFA]">Privasi, Ketentuan &amp; Data</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela privasi"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#8E8E93] hover:text-[#FAFAFA] rounded-lg cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3.5 pb-2.5 border-b glass-divider shrink-0">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 glass-well rounded-lg">
            {(
              [
                ['privacy', 'Kebijakan Privasi'],
                ['terms', 'Syarat & Ketentuan'],
                ['storage', 'Penyimpanan Lokal'],
                ['data', 'Kelola Data'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`min-h-[34px] px-2 text-xs font-medium rounded-md transition-all whitespace-nowrap cursor-pointer ${
                  tab === key
                    ? 'glass-pill-active'
                    : 'text-[#8E8E93] border border-transparent hover:text-[#FAFAFA]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4 text-xs text-[#8E8E93] leading-relaxed">
          {tab === 'privacy' && (
            <div className="space-y-3.5">
              <p className="text-[#52525B] font-mono">
                Kebijakan Privasi MonoDesk · Kepatuhan UU PDP No. 27/2022 &amp; Google API Limited Use
              </p>
              <section className="space-y-1">
                <h3 className="text-sm font-semibold text-[#FAFAFA]">1. Data yang Diproses</h3>
                <p>
                  MonoDesk memproses informasi identitas Google Sign-In (nama tampilan, email terverifikasi,
                  UID Firebase), konten ruang kerja yang Anda buat (catatan, rutinitas, proyek, transaksi
                  dan anggaran IDR), serta data Google Workspace (Calendar, Tasks, Classroom, metadata/cuplikan
                  Gmail) hanya jika Anda memberikan izin OAuth.
                </p>
              </section>
              <section className="space-y-1">
                <h3 className="text-sm font-semibold text-[#FAFAFA]">2. Kepatuhan Google API Limited Use</h3>
                <p>
                  Penggunaan dan transfer informasi yang diterima dari Google API oleh MonoDesk mematuhi{' '}
                  <strong className="text-[#FAFAFA]">Google API Services User Data Policy</strong>, termasuk persyaratan{' '}
                  <strong className="text-[#FAFAFA]">Limited Use</strong>. Token akses Google Workspace hanya disimpan di memori
                  browser selama sesi aktif, tidak pernah dijual, tidak digunakan untuk iklan, dan tidak
                  dipakai untuk melatih model AI publik.
                </p>
              </section>
              <section className="space-y-1">
                <h3 className="text-sm font-semibold text-[#FAFAFA]">3. Pemrosesan oleh Asisten Gemini</h3>
                <p>
                  Saat Anda mengaktifkan dan menekan fitur Asisten Gemini (Briefing, Text2Action, atau Chat),
                  ringkasan konteks ruang kerja dikirim melalui koneksi terenkripsi ke backend MonoDesk dan
                  Google Gemini API untuk menjawab permintaan Anda. Backend tidak menyimpan riwayat prompt
                  di database server.
                </p>
              </section>
              <section className="space-y-1">
                <h3 className="text-sm font-semibold text-[#FAFAFA]">4. Hak Subjek Data (UU PDP)</h3>
                <p>
                  Anda berhak mengakses, memperbaiki, mengekspor (tab <strong className="text-[#FAFAFA]">Kelola Data</strong>), mencabut
                  izin akses Google di pengaturan akun Google Anda, dan menghapus akun beserta seluruh data
                  Anda kapan saja. Pertanyaan privasi &amp; keamanan dapat disampaikan ke pengelola aplikasi.
                </p>
              </section>
            </div>
          )}

          {tab === 'terms' && (
            <div className="space-y-3.5">
              <p className="text-[#52525B] font-mono">Syarat &amp; Ketentuan Penggunaan MonoDesk</p>
              <section className="space-y-1">
                <h3 className="text-sm font-semibold text-[#FAFAFA]">1. Ruang Lingkup Layanan</h3>
                <p>
                  MonoDesk adalah ruang kerja produktivitas pribadi untuk mengelola jadwal, tugas, catatan,
                  proyek, dan pencatatan keuangan IDR pribadi. Dengan masuk atau menggunakan aplikasi, Anda
                  menyetujui ketentuan ini.
                </p>
              </section>
              <section className="space-y-1">
                <h3 className="text-sm font-semibold text-[#FAFAFA]">2. Akun &amp; Penggunaan yang Sah</h3>
                <p>
                  Anda bertanggung jawab menjaga keamanan akun Google dan perangkat yang digunakan. Anda
                  dilarang menyalahgunakan endpoint API, melakukan spam otomatis, atau mengirimkan konten
                  melanggar hukum.
                </p>
              </section>
              <section className="space-y-1">
                <h3 className="text-sm font-semibold text-[#FAFAFA]">3. Penafian Asisten AI</h3>
                <p>
                  Ringkasan jadwal, usulan tugas, draf email Gmail, dan observasi keuangan dari Asisten
                  Gemini bersifat bantu (<em>assistive</em>). Anda wajib meninjau kebenaran informasi sebelum
                  menyimpan perubahan, mengirim email, atau mengambil keputusan keuangan.
                </p>
              </section>
              <section className="space-y-1">
                <h3 className="text-sm font-semibold text-[#FAFAFA]">4. Hukum yang Berlaku</h3>
                <p>Syarat &amp; Ketentuan ini tunduk pada hukum Republik Indonesia.</p>
              </section>
            </div>
          )}

          {tab === 'storage' && (
            <div className="space-y-3.5">
              <p className="text-[#52525B] font-mono">Kebijakan Cookie &amp; Penyimpanan Lokal</p>
              <p>
                MonoDesk <strong className="text-[#FAFAFA]">tidak menggunakan cookie pelacak iklan maupun analytics pihak ketiga</strong>.
              </p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  <strong className="text-[#FAFAFA]">localStorage:</strong> menyimpan data Mode Preview tamu,
                  antrean mutasi offline sebelum tersinkron ke Firestore, serta status persetujuan Asisten AI.
                </li>
                <li>
                  <strong className="text-[#FAFAFA]">IndexedDB:</strong> cache lokal Cloud Firestore dan sesi
                  autentikasi Firebase agar data tetap dapat dibaca saat offline.
                </li>
                <li>
                  <strong className="text-[#FAFAFA]">Service Worker Cache:</strong> menyimpan aset antarmuka
                  PWA untuk pemuatan cepat dan dukungan offline.
                </li>
              </ul>
            </div>
          )}

          {tab === 'data' && (
            <div className="space-y-4">
              <div className="bento-card-nested p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#FAFAFA]" />
                  <h3 className="text-sm font-semibold text-[#FAFAFA]">Ekspor Data Ruang Kerja (JSON)</h3>
                </div>
                <p className="text-xs text-[#8E8E93]">
                  Unduh salinan catatan, rutinitas, proyek, transaksi keuangan, dan anggaran kategori Anda
                  dalam format JSON standar.
                </p>
                <button
                  type="button"
                  onClick={onExportData}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs btn-primary rounded-lg cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Ekspor Data Saya (.json)</span>
                </button>
              </div>

              <div className="bento-card-nested p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Trash2 className="w-4 h-4 text-[#FAFAFA]" />
                  <h3 className="text-sm font-semibold text-[#FAFAFA]">Hapus Akun &amp; Semua Data</h3>
                </div>
                {isAuthenticated ? (
                  <>
                    <p className="text-xs text-[#8E8E93]">
                      Tindakan ini bersifat permanen untuk akun{' '}
                      <span className="font-mono text-[#FAFAFA]">{userEmail || 'aktif'}</span>. Seluruh
                      catatan, rutinitas, proyek, transaksi keuangan, profil Firestore, cache lokal, dan akun
                      Firebase Auth Anda akan dihapus. (Data di Google Calendar/Tasks/Gmail tetap aman di
                      akun Google Anda).
                    </p>
                    <div className="space-y-2">
                      <label className="block text-[11px] text-[#8E8E93]">
                        Ketik <span className="font-mono text-[#FAFAFA]">HAPUS</span> untuk konfirmasi:
                      </label>
                      <input
                        type="text"
                        value={confirmText}
                        onChange={(e) => setConfirmText(e.target.value)}
                        placeholder="HAPUS"
                        className="w-full px-3 py-2 text-xs glass-input rounded-lg text-[#FAFAFA] placeholder:text-[#52525B]"
                      />
                    </div>
                    {deleteError && (
                      <p className="text-xs text-[#FAFAFA]">{deleteError}</p>
                    )}
                    <button
                      type="button"
                      disabled={!canDelete || deleting}
                      onClick={() => void handleDelete()}
                      className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium btn-primary disabled:opacity-40 rounded-lg cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{deleting ? 'Menghapus Akun...' : 'Hapus Permanen Akun & Data'}</span>
                    </button>
                  </>
                ) : (
                  <p className="text-xs text-[#8E8E93]">
                    Anda sedang berada di Mode Preview lokal. Untuk menghapus data cloud, masuk dengan akun
                    Google terlebih dahulu.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
