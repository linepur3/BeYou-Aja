
import { useMemo, useState, type FormEvent } from "react";
import type { Sale, SaleCustomer } from "./salesData";
import { downloadCsv } from "./csv";

type CustomerInput = Omit<SaleCustomer, "id">;

type PendingCustomerEdit = {
  id: string;
  values: CustomerInput;
};

type Props = {
  customers: SaleCustomer[];
  sales: Sale[];
  loading: boolean;
  onSave: (customer: CustomerInput, id?: string) => Promise<void>;
  onDelete: (customerIds: string[]) => Promise<void>;
};

const emptyCustomer: CustomerInput = {
  name: "",
  phone: "",
  address: "",
};

export default function CustomersScreen({
  customers,
  sales,
  loading,
  onSave,
  onDelete,
}: Props) {
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string>();
  const [form, setForm] = useState<CustomerInput>(emptyCustomer);
  const [formError, setFormError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteRequest, setDeleteRequest] = useState<string[] | null>(null);
  const [deleteError, setDeleteError] = useState("");

  // State konfirmasi edit dan proses penyimpanan.
  const [editConfirmation, setEditConfirmation] =
    useState<PendingCustomerEdit | null>(null);
  const [savingCustomer, setSavingCustomer] = useState(false);

  const filteredCustomers = useMemo(() => {
    const term = query.trim().toLowerCase();

    return customers.filter((customer) =>
      !term ||
      `${customer.name} ${customer.phone} ${customer.address}`
        .toLowerCase()
        .includes(term),
    );
  }, [customers, query]);

  const requestedCustomers = customers.filter((customer) =>
    deleteRequest?.includes(customer.id),
  );

  const deletableCustomerIds = requestedCustomers
    .filter(
      (customer) =>
        !sales.some((sale) => sale.customerId === customer.id),
    )
    .map((customer) => customer.id);

  const protectedDeleteCount =
    requestedCustomers.length - deletableCustomerIds.length;

  // Konfirmasi penghapusan pelanggan.
  const confirmCustomerDeletion = async () => {
    if (!deleteRequest || deletableCustomerIds.length === 0) return;

    try {
      await onDelete(deletableCustomerIds);
      setDeleteRequest(null);
      setDeleteError("");
    } catch (error) {
      setDeleteError(
        error instanceof Error
          ? error.message
          : "Pelanggan gagal dihapus.",
      );
    }
  };

  // Ekspor data pelanggan.
  const exportCustomers = () => {
    const rows = [
      [
        "ID pelanggan",
        "Nama",
        "Nomor telepon",
        "Alamat",
        "Jumlah transaksi",
      ],
      ...filteredCustomers.map((customer) => [
        customer.id,
        customer.name,
        customer.phone,
        customer.address,
        sales.filter((sale) => sale.customerId === customer.id).length,
      ]),
    ];

    downloadCsv(rows, "daftar-pelanggan.csv");
  };

  // Membuka modal tambah pelanggan.
  const openCreate = () => {
    setEditingId(undefined);
    setForm(emptyCustomer);
    setFormError("");
    setEditConfirmation(null);
    setModalOpen(true);
  };

  // Membuka modal edit pelanggan.
  const openEdit = (customer: SaleCustomer) => {
    setEditingId(customer.id);
    setForm({
      name: customer.name,
      phone: customer.phone,
      address: customer.address,
    });
    setFormError("");
    setEditConfirmation(null);
    setModalOpen(true);
  };

  // Menutup modal pelanggan.
  const closeCustomerModal = () => {
    if (savingCustomer) return;

    setModalOpen(false);
    setEditConfirmation(null);
    setFormError("");
  };

  // Proses penyimpanan ke API.
  const persistCustomer = async (
    customer: CustomerInput,
    id?: string,
  ) => {
    setSavingCustomer(true);

    try {
      await onSave(customer, id);

      setModalOpen(false);
      setEditConfirmation(null);
      setFormError("");
    } catch (error) {
      setEditConfirmation(null);

      setFormError(
        error instanceof Error
          ? error.message
          : "Data pelanggan gagal disimpan.",
      );
    } finally {
      setSavingCustomer(false);
    }
  };

  // Validasi dan pengaturan alur tambah/edit pelanggan.
  const handleSave = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    const name = form.name.trim();

    if (!name) {
      setFormError("Nama pelanggan wajib diisi.");
      return;
    }

    const values: CustomerInput = {
      name,
      phone: form.phone.trim(),
      address: form.address.trim(),
    };

    // Edit wajib melewati konfirmasi.
    if (editingId) {
      setEditConfirmation({
        id: editingId,
        values,
      });

      return;
    }

    // Tambah pelanggan langsung disimpan.
    await persistCustomer(values);
  };

  // Menjalankan perubahan setelah dikonfirmasi.
  const confirmCustomerEdit = async () => {
    if (!editConfirmation || savingCustomer) return;

    await persistCustomer(
      editConfirmation.values,
      editConfirmation.id,
    );
  };

  return (
    <div className="content customer-content">
      <div className="page-heading">
        <div>
          <div className="eyebrow">DATA PELANGGAN</div>
          <h1>Pelanggan</h1>
          <p className="page-description">
            Kelola informasi pelanggan untuk transaksi penjualan.
          </p>
        </div>

        <button
          className="primary-button"
          type="button"
          onClick={openCreate}
        >
          <Icon name="plus" />
          Tambah pelanggan
        </button>
      </div>

      <section className="product-panel customer-panel">
        <div className="panel-heading">
          <div>
            <h2>Daftar pelanggan</h2>
            <p>
              Nama wajib diisi; nomor telepon dan alamat bersifat opsional.
            </p>
          </div>

          <span className="table-count">
            {customers.length} pelanggan
          </span>
        </div>

        <div className="filter-toolbar customer-toolbar">
          <label className="search-field">
            <Icon name="search" />
            <input
              id="customer-search"
              aria-label="Cari pelanggan"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari nama, nomor telepon, atau alamat"
            />

            {query && (
              <button
                type="button"
                aria-label="Hapus pencarian pelanggan"
                onClick={() => setQuery("")}
              >
                <Icon name="close" />
              </button>
            )}
          </label>

          <button
            className="outline-button customer-export-button"
            type="button"
            onClick={exportCustomers}
            disabled={filteredCustomers.length === 0}
          >
            <Icon name="download" />
            Ekspor CSV
          </button>
        </div>

        {loading ? (
          <div className="empty-state">
            <strong>Memuat data pelanggan...</strong>
            <p>
              Mengambil data pelanggan dari database melalui API.
            </p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="customer-table">
              <thead>
                <tr>
                  <th>PELANGGAN</th>
                  <th>NOMOR TELEPON</th>
                  <th>ALAMAT</th>
                  <th>TRANSAKSI</th>
                  <th>
                    <span className="sr-only">Aksi</span>
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredCustomers.map((customer) => (
                  <tr key={customer.id}>
                    <td>
                      <div className="customer-name-cell">
                        <span className="customer-avatar">
                          {customer.name
                            .trim()
                            .slice(0, 1)
                            .toUpperCase()}
                        </span>

                        <div>
                          <strong>{customer.name}</strong>
                          <small>{customer.id}</small>
                        </div>
                      </div>
                    </td>

                    <td>{customer.phone || "—"}</td>
                    <td>{customer.address || "—"}</td>

                    <td>
                      {sales.filter(
                        (sale) => sale.customerId === customer.id,
                      ).length}
                    </td>

                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="row-action"
                          aria-label={`Edit ${customer.name}`}
                          title="Edit pelanggan"
                          onClick={() => openEdit(customer)}
                        >
                          <Icon name="edit" />
                        </button>

                        <button
                          type="button"
                          className="row-action row-action-danger"
                          aria-label={`Hapus ${customer.name}`}
                          title="Hapus pelanggan"
                          onClick={() => {
                            setDeleteError("");
                            setDeleteRequest([customer.id]);
                          }}
                        >
                          <Icon name="trash" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {filteredCustomers.length === 0 && (
                  <tr>
                    <td colSpan={5}>
                      <div className="empty-state">
                        <div className="empty-icon">
                          <Icon name="search" />
                        </div>
                        <strong>Pelanggan tidak ditemukan</strong>
                        <p>
                          Ubah kata pencarian atau tambahkan pelanggan baru.
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        <div className="table-footer customer-footer">
          <span>
            Menampilkan <strong>{filteredCustomers.length}</strong> dari{" "}
            <strong>{customers.length}</strong> pelanggan
          </span>
          <span>Data pelanggan berasal dari database melalui API.</span>
        </div>
      </section>

      {/* Modal tambah/edit pelanggan */}
      {modalOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeCustomerModal();
            }
          }}
        >
          <section
            className="product-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-modal-title"
          >
            <div className="modal-header">
              <div>
                <span className="eyebrow">
                  {editingId ? "PERBARUI DATA" : "DATA PELANGGAN"}
                </span>

                <h2 id="customer-modal-title">
                  {editingId ? "Edit pelanggan" : "Tambah pelanggan"}
                </h2>

                <p>
                  Informasi pelanggan mengikuti atribut pada kontrak data.
                </p>
              </div>

              <button
                className="icon-button modal-close"
                type="button"
                onClick={closeCustomerModal}
                aria-label="Tutup"
                disabled={savingCustomer}
              >
                <Icon name="close" />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className="form-grid customer-form-grid">
                <label className="form-field full-field">
                  <span>
                    Nama pelanggan <b>*</b>
                  </span>
                  <input
                    autoFocus
                    maxLength={120}
                    value={form.name}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        name: event.target.value,
                      })
                    }
                    placeholder="Masukkan nama pelanggan"
                    required
                  />
                </label>

                <label className="form-field full-field">
                  <span>
                    Nomor telepon <small>(opsional)</small>
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={30}
                    value={form.phone}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        phone: event.target.value.replace(/\D/g, ""),
                      }))
                    }
                    placeholder="Contoh: 081234567890"
                  />
                </label>

                <label className="form-field full-field">
                  <span>
                    Alamat <small>(opsional)</small>
                  </span>
                  <textarea
                    rows={3}
                    maxLength={250}
                    value={form.address}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        address: event.target.value,
                      })
                    }
                    placeholder="Masukkan alamat pelanggan"
                  />
                </label>
              </div>

              {formError && (
                <p className="form-error" role="alert">
                  {formError}
                </p>
              )}

              <div className="modal-footer">
                <span>
                  <b>*</b> Wajib diisi
                </span>

                <div>
                  <button
                    className="outline-button"
                    type="button"
                    onClick={closeCustomerModal}
                    disabled={savingCustomer}
                  >
                    Batal
                  </button>

                  <button
                    className="primary-button"
                    type="submit"
                    disabled={savingCustomer}
                  >
                    {savingCustomer
                      ? "Menyimpan..."
                      : editingId
                        ? "Tinjau perubahan"
                        : "Simpan pelanggan"}
                  </button>
                </div>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Dialog konfirmasi edit pelanggan */}
      {editConfirmation && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !savingCustomer
            ) {
              setEditConfirmation(null);
            }
          }}
        >
          <section
            className="product-modal confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="customer-edit-confirm-title"
          >
            <div className="modal-header">
              <div>
                <span className="eyebrow">
                  KONFIRMASI PERUBAHAN
                </span>

                <h2 id="customer-edit-confirm-title">
                  Simpan perubahan pelanggan?
                </h2>

                <p>
                  Perubahan informasi pelanggan{" "}
                  {editConfirmation.values.name} akan disimpan ke database.
                  Pastikan informasi sudah benar.
                </p>
              </div>

              <button
                className="icon-button modal-close"
                type="button"
                onClick={() => setEditConfirmation(null)}
                aria-label="Tutup"
                disabled={savingCustomer}
              >
                <Icon name="close" />
              </button>
            </div>

            <div className="modal-footer">
              <span>Periksa kembali sebelum menyimpan.</span>

              <div>
                <button
                  className="outline-button"
                  type="button"
                  onClick={() => setEditConfirmation(null)}
                  disabled={savingCustomer}
                >
                  Kembali
                </button>

                <button
                  className="primary-button"
                  type="button"
                  onClick={() => void confirmCustomerEdit()}
                  disabled={savingCustomer}
                >
                  {savingCustomer
                    ? "Menyimpan..."
                    : "Ya, simpan perubahan"}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Dialog konfirmasi hapus pelanggan */}
      {deleteRequest && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setDeleteRequest(null);
            }
          }}
        >
          <section
            className="product-modal confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="customer-delete-title"
          >
            <div className="modal-header">
              <div>
                <span className="eyebrow">KONFIRMASI HAPUS</span>

                <h2 id="customer-delete-title">
                  {deletableCustomerIds.length
                    ? "Hapus pelanggan terpilih?"
                    : "Pelanggan tidak dapat dihapus"}
                </h2>

                <p>
                  {deletableCustomerIds.length
                    ? `${deletableCustomerIds.length} pelanggan akan dihapus.${protectedDeleteCount
                      ? ` ${protectedDeleteCount} pelanggan dengan riwayat transaksi akan tetap disimpan.`
                      : ""
                    }`
                    : "Pelanggan ini memiliki riwayat transaksi dan harus tetap disimpan."}
                </p>
              </div>

              <button
                className="icon-button modal-close"
                type="button"
                onClick={() => setDeleteRequest(null)}
                aria-label="Tutup"
              >
                <Icon name="close" />
              </button>
            </div>

            {deleteError && (
              <p className="form-error" role="alert">
                {deleteError}
              </p>
            )}

            <div className="modal-footer">
              <span>
                {protectedDeleteCount
                  ? "Riwayat transaksi tetap aman."
                  : "Tindakan ini tidak dapat dibatalkan."}
              </span>

              <div>
                <button
                  className="outline-button"
                  type="button"
                  onClick={() => setDeleteRequest(null)}
                >
                  Batal
                </button>

                {deletableCustomerIds.length > 0 ? (
                  <button
                    className="danger-button"
                    type="button"
                    onClick={() => void confirmCustomerDeletion()}
                  >
                    <Icon name="trash" />
                    Hapus pelanggan
                  </button>
                ) : (
                  <button
                    className="primary-button"
                    type="button"
                    onClick={() => setDeleteRequest(null)}
                  >
                    Mengerti
                  </button>
                )}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function Icon({
  name,
  size = 17,
}: {
  name: "plus" | "search" | "close" | "edit" | "download" | "trash";
  size?: number;
}) {
  const paths = {
    plus: <><path d="M12 5v14M5 12h14" /></>,
    search: (
      <>
        <circle cx="10.8" cy="10.8" r="6.8" />
        <path d="m16 16 4.5 4.5" />
      </>
    ),
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    edit: (
      <path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z" />
    ),
    download: (
      <>
        <path d="M12 3v12m0 0 4-4m-4 4-4-4" />
        <path d="M4 17v4h16v-4" />
      </>
    ),
    trash: (
      <>
        <path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6" />
        <path d="M10 11v5m4-5v5" />
      </>
    ),
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
