import React, { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, Navigate } from 'react-router-dom'
import { Eye, EyeOff, ChevronRight, X, User, Lock, ChevronDown, Cpu } from 'lucide-react'
import api from './api/axios'
import Dashboard from './pages/Dashboard'
//import bgLogin from './assets/bg1.png'
import logo from './assets/logo.png'
import MainLayout from './layouts/MainLayout'
import Account from './pages/Account';
import Login from './pages/Login';

import UnderConstruction from './components/organisms/UnderConstruction';
import UserManagement from './pages/UserManagement';
import MasterAgen from './pages/MasterAgen';
import MasterHariLibur from './pages/MasterHariLibur';
import MasterKodePos from './pages/MasterKodePos';
import MasterTarifEkonomis from './pages/MasterTarifEkonomis';
import MasterTarifReguler from './pages/MasterTarifReguler';
import MasterTarifUnit from './pages/MasterTarifUnit';
import MarketingBTT from './pages/MarketingBTT';
import SecuritySettings from './pages/SecuritySettings';
import MasterCustomer from './pages/MasterCustomer';
import BttPrintPage from './pages/BttPrintPage';
import BttClosingHarianDashboard from './components/organisms/BttClosingHarianDashboard';
import MasterAreaLoper from './pages/MasterAreaLoper';
import SuratPengantarPengiriman from './pages/SuratPengantarPengiriman';
import SuratPengantarTurun from './pages/SuratPengantarTurun';
import Loper from './pages/Loper';
import SuratKembaliBTT from './pages/SuratKembaliBTT';
import SuratPengantarPrint from './pages/SuratPengantarPrint';
import SuratPengantarPAD from './pages/SuratPengantarPAD';
import MarketingBDB from './pages/MarketingBDB';
import MarketingMonitoringBTT from './pages/MarketingMonitoringBTT';
import PengembalianSuratJalanCustomer from './pages/PengembalianSuratJalanCustomer';
import TambahPengembalianSuratJalan from './pages/TambahPengembalianSuratJalan';
import ProsesPacking from './pages/ProsesPacking';
import MasterAreaTidakDilayani from './pages/MasterAreaTidakDilayani';
import MasterDeviceKaryawan from './pages/MasterDeviceKaryawan';
import MasterKendaraan from './pages/MasterKendaraan';
import MasterSewaKendaraan from './pages/MasterSewaKendaraan';
import MasterKorwil from './pages/MasterKorwil';
import MasterSopir from './pages/MasterSopir';
import MasterTrayek from './pages/MasterTrayek';
import TarifCarter from './pages/TarifCarter';
import SuratLoper from './pages/SuratLoper';
import LoperDeadline from './pages/LoperDeadline';
import Pengambilan from './pages/Pengambilan';
import PengambilanRetur from './pages/PengambilanRetur';
import MasterConfigParam from './pages/MasterConfig';
import AreaCustomer from './pages/AreaCustomer';
import MasterHargaPerwilayah from './pages/MasterHargaPerwilayah';
import MonitoringLokasiKaryawan from "./pages/MonitoringLokasiKaryawan";
import PerawatanKendaraan from "./pages/PerawatanKendaraan";
import MasterLeadTimeCustomer from "./pages/MasterLeadTimeCustomer";
import MasterCustomerNew from "./pages/MasterCustomerNew";
import MasterTarifCustomer from './pages/MasterTarifCustomer';
import TarifHandlingPropinsi from './pages/TarifHandlingPropinsi';
import TarifPaket from './pages/TarifPaket';
import JenisKendaraanCarter from './pages/JenisKendaraanCarter';
import MasterVendor from './pages/MasterVendor';
import LaporanLSPB from './pages/LaporanLSPB';
import LaporanLSPBV2 from './pages/LaporanLSPBV2';
import LaporanBarangTurun from './pages/LaporanBarangTurun';
import LaporanBTTBelumKembali from './pages/LaporanBTTBelumKembali';
import LaporanDataPenerimaCustomer from './pages/LaporanDataPenerimaCustomer';
import LaporanPendapatanOperasional from './pages/LaporanPendapatanOperasional';
import LoadingBarang from './pages/LoadingBarang';
import PembongkaranBarang from './pages/PembongkaranBarang';
import InventoryCustomer from './pages/InventoryCustomer';
import PengeluaranInventoryCustomer from './pages/PengeluaranInventoryCustomer';
import PengembalianBTT from './pages/PengembalianBTT';
import BarangRetur from './pages/BarangRetur';
import PengisianBBM from './pages/PengisianBBM';

import SuratMuatanUdara from './pages/SuratMuatanUdara';
import HasilLoper from './pages/HasilLoper';
import CetakSuratPengiriman from './pages/CetakSuratPengiriman';
import StokBarangGudang from './pages/StokBarangGudang';
import VoucherBBM from './pages/VoucherBBM';
import JurnalTidakSeimbang from './pages/JurnalTidakSeimbang';
import CetakBukuBesar from './pages/CetakBukuBesar';
import CetakNeracaSaldo from './pages/CetakNeracaSaldo';
import CetakNeraca from './pages/CetakNeraca';
import CetakRugiLaba from './pages/CetakRugiLaba';
import CetakPosisiKeuangan from './pages/CetakPosisiKeuangan';
import CetakLabaRugiKomprehensif from './pages/CetakLabaRugiKomprehensif';
import DaftarBank from './pages/DaftarBank';
import DaftarPemasukanPengeluaran from './pages/DaftarPemasukanPengeluaran';
import DaftarKelompokPerkiraan from './pages/DaftarKelompokPerkiraan';
import DaftarKodePerkiraan from './pages/DaftarKodePerkiraan';
import DaftarSGU from './pages/DaftarSGU';
import DaftarAkunPiutangSetoran from './pages/DaftarAkunPiutangSetoran';
import InsentifLoper from './pages/InsentifLoper';
import Jurnal from './pages/Jurnal';
import KalkulasiKomisiSopir from "./pages/KalkulasiKomisiSopir";
import KasMasukKeluar from './pages/KasMasukKeluar';
import PembayaranVendor from './pages/PembayaranVendor';
import PostingJurnal from './pages/PostingJurnal';
import SetoranCOD from './pages/SetoranCOD';
import AgingPiutang from './pages/AgingPiutang';
import ApprovalCustomer from './pages/ApprovalCustomer';
import BTTTagihTujuan from "./pages/BTTTagihTujuan";
import CreditNote from './pages/CreditNote';
import Invoice from "./pages/Invoice";
import KondisiBTT from "./pages/KondisiBTT";
import FakturPajak from './pages/FakturPajak';
import MutasiPiutang from "./pages/MutasiPiutang";
import TagihInvoice from "./pages/TagihInvoice";
import PenerimaanPembayaran from './pages/PenerimaanPembayaran';
import PenerimaanPenagihanKolektor from "./pages/PenerimaanPenagihanKolektor";
import PenerimaanSetoranAgen from "./pages/PenerimaanSetoranAgen";
import ProformaInvoice from "./pages/ProformaInvoice";
import ProsesPiutang from './pages/ProsesPiutang';
import RevisiBTTAPL from "./pages/RevisiBTTAPL";
import SaldoAwalPiutang from "./pages/SaldoAwalPiutang";
import TukarFaktur from "./pages/TukarFaktur";
import AgingHutang from "./pages/AgingHutang";
import InvoiceVendor from "./pages/InvoiceVendor";
import MasterKaryawan from './pages/MasterKaryawan';
import DaftarFormHRD from './pages/DaftarFormHRD';
import MasterDalamKota from './pages/MasterDalamKota';
import CekNobttManual from './pages/CekNobttManual';
import LaporanHandlingBarangNaik from './pages/LaporanHandlingBarangNaik';
import LaporanBTTCounter from './pages/LaporanBTTCounter';
import LaporanPenjualanHarian from './pages/LaporanPenjualanHarian';
import LaporanPenjualan from './pages/LaporanPenjualan';
import BttOutstanding from './pages/BttOutstanding';
import MonitoringBtt from './pages/MonitoringBtt';
import PackingList from './pages/PackingList';
import Asuransi from './pages/Asuransi';
import OrderJemput from './pages/OrderJemput';
import TerimaBTTKembali from './pages/TerimaBTTKembali';
import PenerimaanRetur from "./pages/PenerimaanRetur";
import PenerimaanPembayaranKasir from "./pages/PenerimaanPembayaranKasir";
import SetoranPenjualanTunai from "./pages/SetoranPenjualanTunai";
import UploadTransportPlanningCSV from "./pages/UploadTransportPlanningCSV";
import UploadDataPembuatanBTT from "./pages/UploadDataPembuatanBTT";
import CustomerKhusus from "./pages/CustomerKhusus";
import BTTUploadV2 from "./pages/BTTUploadV2";
import DNUpload from './pages/DNUpload';
import UploadHasilLoperCSV from './pages/UploadHasilLoperCSV';
import SettingOperasional from './pages/SettingOperasional';
import ManajemenBanner from './pages/settings/ManajemenBanner';
import MasterUangMuka from './pages/MasterUangMuka';
import SuratTugas from './pages/SuratTugas';
import MobileValidasiSuratTugas from './pages/MobileValidasiSuratTugas';
import ScanSuratTugas from './pages/ScanSuratTugas';
import UploadKimiaFarmaCSV from "./pages/UploadKimiaFarmaCSV";
import BttBarcodePrintPage from './pages/BttBarcodePrintPage';
import DriverPortal from './pages/DriverPortal';
import Insentif from './pages/Insentif';

const getCompanyName = (pt) => {
  if (pt === 'A') return 'Dakota Buana Sarana';
  if (pt === 'B') return 'Dakota Lintas Buana';
  if (pt === 'C') return 'Dakota Logistik Indonesia';
  return pt;
};

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<Login />} />

      <Route path="/dashboard" element={<MainLayout><Dashboard /></MainLayout>} />
      <Route path="/account" element={<MainLayout><Account /></MainLayout>} />

      {/* <Route path="/marketing" element={<MainLayout><UnderConstruction menuName="Marketing" /></MainLayout>} /> */}
      <Route path="/marketing" element={<Navigate to="/marketing/master-customer" replace />} />
      <Route path="/marketing/master-customer" element={<MainLayout><MasterCustomer /></MainLayout>} />
      <Route path="/marketing/BTT" element={<MainLayout><MarketingBTT /></MainLayout>} />
      <Route path="/marketing/btt/print" element={<BttPrintPage />} />
      <Route path="/marketing/bdb" element={<MainLayout><MarketingBDB /></MainLayout>} />
      <Route path="/marketing/cetak-btt" element={<MainLayout><MarketingBTT /></MainLayout>} />
      <Route path="/marketing/monitoring-btt" element={<MainLayout><MarketingMonitoringBTT /></MainLayout>} />
      <Route path="/marketing/pengembalian-surat-jalan-customer" element={<MainLayout><PengembalianSuratJalanCustomer menuName="Pengembalian SJ" /></MainLayout>} />
      <Route path="/marketing/pengembalian-surat-jalan-customer/add" element={<MainLayout><TambahPengembalianSuratJalan /></MainLayout>} />
      <Route path="/marketing/closing-harian" element={<MainLayout><BttClosingHarianDashboard /></MainLayout>} />
      <Route path="/marketing/closing-harian-agen" element={<MainLayout><BttClosingHarianDashboard /></MainLayout>} />
      <Route path="/marketing/upload-csv" element={<MainLayout><UnderConstruction menuName="Upload CSV" /></MainLayout>} />
      <Route path="/marketing/pengemasan-barang-kurir" element={<MainLayout><UnderConstruction menuName="Pengemasan Barang Kurir" /></MainLayout>} />
      <Route path="/marketing/customer-upload-csv" element={<MainLayout><UnderConstruction menuName="Customer Upload CSV" /></MainLayout>} />
      <Route path="/marketing/proses-packing" element={<MainLayout><ProsesPacking /></MainLayout>} />

      <Route path="/operasional" element={<MainLayout><UnderConstruction menuName="Operasional" /></MainLayout>} />
      <Route path="/operasional/pengembalian" element={<MainLayout><UnderConstruction /></MainLayout>} />
      <Route path="/operasional/sp-terima/print-nota/:id" element={<SuratPengantarPrint />} />

      <Route path="/operasional/surat-pengantar-pengiriman" element={<MainLayout><SuratPengantarPengiriman /></MainLayout>} />
      <Route path="/operasional/surat-pengantar-sp-pad" element={<MainLayout><SuratPengantarPAD /></MainLayout>} />
      <Route path="/operasional/surat-kembali-btt" element={<MainLayout><SuratKembaliBTT /></MainLayout>} />
      <Route path="/operasional/surat-pengantar-turun" element={<MainLayout><SuratPengantarTurun /></MainLayout>} />
      <Route path="/operasional/hasil-loper" element={<MainLayout><HasilLoper menuName="HasilLoper" /></MainLayout>} />

      <Route path="/operasional/laporan-lspb" element={<MainLayout><LaporanLSPB menuName="LaporanLSPB" /></MainLayout>} />
      <Route path="/operasional/laporan-lspb-v2" element={<MainLayout><LaporanLSPBV2 menuName="LaporanLSPBV2" /></MainLayout>} />
      <Route path="/operasional/laporan-barang-turun" element={<MainLayout><LaporanBarangTurun menuName="LaporanBarangTurun" /></MainLayout>} />
      <Route path="/operasional/laporan-btt-belum-kembali" element={<MainLayout><LaporanBTTBelumKembali menuName="LaporanBTTBelumKembali" /></MainLayout>} />
      <Route path="/operasional/laporan-data-penerima-customer" element={<MainLayout><LaporanDataPenerimaCustomer menuName="LaporanDataPenerimaCustomer" /></MainLayout>} />
      <Route path="/operasional/laporan-pendapatan-operasional" element={<MainLayout><LaporanPendapatanOperasional menuName="LaporanPendapatanOperasional" /></MainLayout>} />
      <Route path="/operasional/inventory-customer" element={<MainLayout><InventoryCustomer menuName="InventoryCustomer" /></MainLayout>} />
      <Route path="/operasional/pengeluaran-inventory-customer" element={<MainLayout><PengeluaranInventoryCustomer menuName="PengeluaranInventoryCustomer" /></MainLayout>} />
      <Route path="/operasional/pengembalian-btt" element={<MainLayout><PengembalianBTT menuName="PengembalianBTT" /></MainLayout>} />
      <Route path="/operasional/pengembalian/barang-retur" element={<MainLayout><BarangRetur menuName="BarangRetur" /></MainLayout>} />

      <Route path="/operasional/pengisian-bbm" element={<MainLayout><PengisianBBM menuName="PengisianBBM" /></MainLayout>} />
      <Route path="/operasional/surat-tugas" element={<MainLayout><SuratTugas menuName="SuratTugas" /></MainLayout>} />
      <Route path="/operasional/scan-surat-tugas" element={<MobileValidasiSuratTugas />} />
      <Route path="/scan-surat-tugas" element={<MobileValidasiSuratTugas />} />
      <Route path="/operasional/scan-surat-tugas" element={<ScanSuratTugas />} />

      <Route path="/operasional/surat-muatan-udara" element={<MainLayout><SuratMuatanUdara menuName="SuratMuatanUdara" /></MainLayout>} />
      <Route path="/operasional/cetak-surat-pengiriman" element={<MainLayout><CetakSuratPengiriman menuName="CetakSuratPengiriman" /></MainLayout>} />

      <Route path="/operasional/loading-barang" element={<MainLayout><LoadingBarang menuName="LoadingBarang" /></MainLayout>} />
      <Route path="/operasional/loper" element={<MainLayout><Loper menuName="Loper" /></MainLayout>} />
      <Route path="/operasional/loper-deadline" element={<MainLayout><LoperDeadline menuName="LoperDeadline" /></MainLayout>} />
      <Route path="/operasional/pembongkaran-barang" element={<MainLayout><PembongkaranBarang menuName="PembongkaranBarang" /></MainLayout>} />
      <Route path="/operasional/stok/stok-barang-gudang" element={<MainLayout><StokBarangGudang /></MainLayout>} />
      <Route path="/operasional/voucher-bbm" element={<MainLayout><VoucherBBM /></MainLayout>} />

      <Route path="/Master" element={<MainLayout><UnderConstruction menuName="Master Data" /></MainLayout>} />
      <Route path="/master/master-dalam-kota" element={<MainLayout><MasterDalamKota /></MainLayout>} />
      <Route path="/Master/area-customer" element={<MainLayout><AreaCustomer /></MainLayout>} />
      <Route path="/Master/master-agen" element={<MainLayout><MasterAgen menuName="master-agen" /></MainLayout>} />
      <Route path="/Master/master-area-loper" element={<MainLayout><MasterAreaLoper menuName="master-area-loper" /></MainLayout>} />
      <Route path="/Master/master-area-tidak-dilayani" element={<MainLayout><MasterAreaTidakDilayani /></MainLayout>} />
      <Route path="/master/master-device-karyawan" element={<MainLayout><MasterDeviceKaryawan /></MainLayout>} />
      <Route path="/master/monitoring-karyawan" element={<MainLayout><MonitoringLokasiKaryawan /></MainLayout>} />
      <Route path="/master/master-harga-perwilayah" element={<MainLayout><MasterHargaPerwilayah /></MainLayout>} />
      <Route path="/master/master-kendaraan" element={<MainLayout><MasterKendaraan /></MainLayout>} />
      <Route path="/master/perawatan-kendaraan" element={<MainLayout><PerawatanKendaraan /></MainLayout>} />
      <Route path="/master/master-sewa-kendaraan" element={<MainLayout><MasterSewaKendaraan /></MainLayout>} />
      <Route path="/master/master-kodepos" element={<MainLayout><MasterKodePos menuName="master-kodepos" /></MainLayout>} />
      <Route path="/master/master-korwil" element={<MainLayout><MasterKorwil menuName="master-korwil" /></MainLayout>} />
      <Route path="/master/master-leadtime-customer" element={<MainLayout><MasterLeadTimeCustomer menuName="master-leadtime-customer" /></MainLayout>} />
      <Route path="/master/master-customer-new" element={<MainLayout><MasterCustomerNew menuName="master-customer-new" /></MainLayout>} />

      <Route path="/master/master-sopir" element={<MainLayout><MasterSopir menuName="master-sopir" /></MainLayout>} />
      <Route path="/master/master-trayek" element={<MainLayout><MasterTrayek menuName="master-trayek" /></MainLayout>} />
      <Route path="/master/tarif-carter" element={<MainLayout><TarifCarter menuName="TarifCarter" /></MainLayout>} />
      <Route path="/master/tarif-ekonomis" element={<MainLayout><MasterTarifEkonomis menuName="MasterTarifEkonomis" /></MainLayout>} />
      <Route path="/master/tarif-umum" element={<MainLayout><MasterTarifReguler menuName="MasterTarifReguler" /></MainLayout>} />
      <Route path="/master/tarif-unit" element={<MainLayout><MasterTarifUnit menuName="MasterTarifUnit" /></MainLayout>} />
      <Route path="/master/tarif-customer" element={<MainLayout><MasterTarifCustomer menuName="MasterTarifCustomer" /></MainLayout>} />
      <Route path="/master/tarif-handling-propinsi" element={<MainLayout><TarifHandlingPropinsi menuName="TarifHandlingPropinsi" /></MainLayout>} />
      <Route path="/master/tarif-paket" element={<MainLayout><TarifPaket menuName="TarifPaket" /></MainLayout>} />
      <Route path="/master/jenis-kendaraan-carter" element={<MainLayout><JenisKendaraanCarter menuName="JenisKendaraanCarter" /></MainLayout>} />
      <Route path="/master/master-vendor" element={<MainLayout><MasterVendor menuName="MasterVendor" /></MainLayout>} />
      <Route path="/master/hari-libur" element={<MainLayout><MasterHariLibur menuName="MasterHariLibur" /></MainLayout>} />

      <Route path="/hutang/aging-hutang" element={<MainLayout><AgingHutang menuName="AgingHutang" /></MainLayout>} />
      <Route path="/hutang/invoice-vendor" element={<MainLayout><InvoiceVendor menuName="InvoiceVendor" /></MainLayout>} />

      <Route path="/Piutang" element={<MainLayout><AgingPiutang /></MainLayout>} />
      <Route path="/piutang/agingpiutang" element={<MainLayout><AgingPiutang /></MainLayout>} />
      <Route path="/agingpiutang" element={<MainLayout><AgingPiutang /></MainLayout>} />
      <Route path="/piutang/approval-customer" element={<MainLayout><ApprovalCustomer /></MainLayout>} />
      <Route path="/piutang/BTTTagihTujuan" element={<MainLayout><BTTTagihTujuan /></MainLayout>} />
      <Route path="/piutang/credit-note" element={<MainLayout><CreditNote /></MainLayout>} />
      <Route path="/piutang/invoice" element={<MainLayout><Invoice /></MainLayout>} />
      <Route path="/piutang/kondisi-btt" element={<MainLayout><KondisiBTT /></MainLayout>} />
      <Route path="/piutang/faktur-pajak" element={<MainLayout><FakturPajak /></MainLayout>} />
      <Route path="/piutang/mutasi-piutang" element={<MainLayout><MutasiPiutang menuName="MutasiPiutang" /></MainLayout>} />
      <Route path="/piutang/tagih-invoice" element={<MainLayout><TagihInvoice menuName="TagihInvoice" /></MainLayout>} />
      <Route path="/piutang/pencairan-giro" element={<MainLayout><UnderConstruction menuName="PencairanGiro" /></MainLayout>} />
      <Route path="/piutang/penerimaan-pembayaran" element={<MainLayout><PenerimaanPembayaran menuName="PenerimaanPembayaran" /></MainLayout>} />
      <Route path="/piutang/penerimaan-penagihan-kolektor" element={<MainLayout><PenerimaanPenagihanKolektor menuName="PenerimaanPenagihanKolektor" /></MainLayout>} />
      <Route path="/piutang/penerimaan-setoran-agen" element={<MainLayout><PenerimaanSetoranAgen menuName="PenerimaanSetoranAgen" /></MainLayout>} />
      <Route path="/piutang/proforma-invoice" element={<MainLayout><ProformaInvoice menuName="ProformaInvoice" /></MainLayout>} />
      <Route path="/piutang/proses-piutang" element={<MainLayout><ProsesPiutang menuName="ProsesPiutang" /></MainLayout>} />
      <Route path="/piutang/revisi-btt-apl" element={<MainLayout><RevisiBTTAPL menuName="RevisiBTTAPL" /></MainLayout>} />
      <Route path="/piutang/saldo-awal-piutang" element={<MainLayout><SaldoAwalPiutang menuName="SaldoAwalPiutang" /></MainLayout>} />
      <Route path="/piutang/tukar-faktur" element={<MainLayout><TukarFaktur /></MainLayout>} />

      <Route path="/klaim" element={<MainLayout><UnderConstruction menuName="Klaim" /></MainLayout>} />

      <Route path="/hrd" element={<Navigate to="/hrd/karyawan" replace />} />
      <Route path="/hrd/karyawan" element={<MainLayout><MasterKaryawan /></MainLayout>} />
      <Route path="/hrd/MasterKaryawan" element={<MainLayout><MasterKaryawan /></MainLayout>} />
      <Route path="/hrd/form" element={<MainLayout><DaftarFormHRD /></MainLayout>} />

      <Route path="/pengambilan/barang-sendiri" element={<MainLayout><Pengambilan /></MainLayout>} />
      <Route path="/pengambilan/pengambilan-retur" element={<MainLayout><PengambilanRetur /></MainLayout>} />

      <Route path="/general-ledger" element={<Navigate to="/general-ledger/jurnal-tidak-seimbang" replace />} />
      {/* <Route path="/general-ledger" element={<MainLayout><UnderConstruction menuName="General Ledger" /></MainLayout>} /> */}

      <Route path="/general-ledger/jurnal-tidak-seimbang" element={<MainLayout><JurnalTidakSeimbang /></MainLayout>} />
      <Route path="/general-ledger/cetak" element={<Navigate to="/general-ledger/cetak/cetak-buku-besar" replace />} />
      <Route path="/general-ledger/cetak/cetak-buku-besar" element={<MainLayout><CetakBukuBesar /></MainLayout>} />
      <Route path="/general-ledger/cetak/cetak-neraca-saldo" element={<MainLayout><CetakNeracaSaldo /></MainLayout>} />
      <Route path="/general-ledger/cetak/cetak-neraca" element={<MainLayout><CetakNeraca /></MainLayout>} />
      <Route path="/general-ledger/cetak/cetak-rugi-laba" element={<MainLayout><CetakRugiLaba /></MainLayout>} />
      <Route path="/general-ledger/cetak/cetak-posisi-keuangan" element={<MainLayout><CetakPosisiKeuangan /></MainLayout>} />
      <Route path="/general-ledger/cetak/cetak-rugi-laba-komprehensif" element={<MainLayout><CetakLabaRugiKomprehensif /></MainLayout>} />

      <Route path="/general-ledger/daftar" element={<Navigate to="/general-ledger/daftar/daftar-bank" replace />} />
      <Route path="/general-ledger/daftar/daftar-bank" element={<MainLayout><DaftarBank /></MainLayout>} />
      <Route path="/general-ledger/daftar/daftar-pemasukan-pengeluaran" element={<MainLayout><DaftarPemasukanPengeluaran /></MainLayout>} />
      <Route path="/general-ledger/daftar/daftar-kelompok-perkiraan" element={<MainLayout><DaftarKelompokPerkiraan /></MainLayout>} />
      <Route path="/general-ledger/daftar/daftar-kode-perkiraan" element={<MainLayout><DaftarKodePerkiraan /></MainLayout>} />
      <Route path="/general-ledger/daftar/daftar-sgu" element={<MainLayout><DaftarSGU /></MainLayout>} />
      <Route path="/general-ledger/daftar/daftar-akun-piutang-setoran" element={<MainLayout><DaftarAkunPiutangSetoran /></MainLayout>} />

      <Route path="/general-ledger/insentif-loper" element={<MainLayout><InsentifLoper /></MainLayout>} />
      <Route path="/general-ledger/jurnal" element={<MainLayout><Jurnal /></MainLayout>} />
      <Route path="/general-ledger/komisi-sopir" element={<MainLayout><KalkulasiKomisiSopir /></MainLayout>} />
      <Route path="/general-ledger/kas-masuk-keluar" element={<MainLayout><KasMasukKeluar /></MainLayout>} />
      <Route path="/general-ledger/pembayaran-vendor" element={<MainLayout><PembayaranVendor /></MainLayout>} />
      <Route path="/general-ledger/posting-jurnal" element={<MainLayout><PostingJurnal /></MainLayout>} />
      <Route path="/general-ledger/setoran-cod" element={<MainLayout><SetoranCOD /></MainLayout>} />

      <Route path="/marketing/cek-nobtt-manual" element={<MainLayout><CekNobttManual /></MainLayout>} />

      <Route path="/laporan/handling-barang-naik" element={<MainLayout><LaporanHandlingBarangNaik /></MainLayout>} />
      <Route path="/laporan/btt-counter" element={<MainLayout><LaporanBTTCounter /></MainLayout>} />
      <Route path="/laporan/penjualan-harian" element={<MainLayout><LaporanPenjualanHarian /></MainLayout>} />
      <Route path="/laporan/penjualan" element={<MainLayout><LaporanPenjualan /></MainLayout>} />

      <Route path="/laporan/btt-outstanding" element={<MainLayout><BttOutstanding /></MainLayout>} />
      <Route path="/laporan/monitoring-btt" element={<MainLayout><MonitoringBtt /></MainLayout>} />

      <Route path="/marketing/pengajuan-khusus" element={<MainLayout><Asuransi /></MainLayout>} />
      <Route path="/marketing/pengajuan-khusus/packing-list" element={<MainLayout><PackingList /></MainLayout>} />
      <Route path="/marketing/pengajuan-khusus/asuransi" element={<MainLayout><Asuransi /></MainLayout>} />
      <Route path="/marketing/pengajuan-khusus/order-jemput" element={<MainLayout><OrderJemput /></MainLayout>} />
      <Route path="/marketing/penerimaan-btt/terima-btt-kembali" element={<MainLayout><TerimaBTTKembali /></MainLayout>} />
      <Route path="/marketing/penerimaan-btt/penerimaan-retur-btt" element={<MainLayout><PenerimaanRetur /></MainLayout>} />
      <Route path="/marketing/penerimaan-btt/penerimaan-pembayaran-kasir" element={<MainLayout><PenerimaanPembayaranKasir /></MainLayout>} />

      <Route path="/marketing/setoran-penjualan-tunai" element={<MainLayout><SetoranPenjualanTunai /></MainLayout>} />
      <Route path="/marketing/customer-upload-CSV/upload-transport-planning-csv" element={<MainLayout><UploadTransportPlanningCSV /></MainLayout>} />
      <Route path="/marketing/customer-upload-csv/customer-khusus" element={<MainLayout><CustomerKhusus /></MainLayout>} />
      <Route path="/marketing/customer-upload-CSV/upload-data-pembuatan-btt" element={<MainLayout><UploadDataPembuatanBTT /></MainLayout>} />

      <Route path="/marketing/btt-upload-v2" element={<MainLayout><BTTUploadV2 /></MainLayout>} />
      <Route path="/marketing/dn-upload" element={<MainLayout><DNUpload /></MainLayout>} />
      <Route path="/marketing/hasil-loper/upload-hasil-loper-csv" element={<MainLayout><UploadHasilLoperCSV /></MainLayout>} />

      <Route path="/Settings" element={<Navigate to="/settings/users" replace />} />
      <Route path="/settings/users" element={<MainLayout><UserManagement menuName="UserManagement" /></MainLayout>} />
      <Route path="/settings/configurasi" element={<MainLayout><MasterConfigParam menuName="configurasi" /></MainLayout>} />
      <Route path="/settings/security" element={<MainLayout><SecuritySettings menuName="SecuritySettings" /></MainLayout>} />
      <Route path="/settings/operasional" element={<MainLayout><SettingOperasional menuName="SettingOperasional" /></MainLayout>} />
      <Route path="/settings/manajemen-banner" element={<MainLayout><ManajemenBanner menuName="Manajemen Banner Depan" /></MainLayout>} />

      <Route path="/master/uang-muka" element={<MainLayout><MasterUangMuka menuName="MasterUangMuka" /></MainLayout>} />
      <Route path="/marketing/customer-upload-CSV/upload-kimia-farma-csv" element={<MainLayout><UploadKimiaFarmaCSV menuName="UploadKimiaFarmaCSV" /></MainLayout>} />
      <Route path="/marketing/btt/barcode" element={<BttBarcodePrintPage />} />
      <Route path="/scan-surat-tugas" element={<ScanSuratTugas />} />

      <Route path="/operasional/driver-portal" element={<DriverPortal />} />
      <Route path="/driver/portal" element={<DriverPortal />} />

      <Route path="/insentif" element={<Navigate to="/insentif/insentif-pic" replace />} />
      <Route path="/Insentif/Insentif" element={<Navigate to="/insentif/insentif-pic" replace />} />
      <Route path="/insentif/insentif-pic" element={<MainLayout><Insentif menuName="Insentif" /></MainLayout>} />



      {/* Jika nanti ada halaman lain, tinggal bungkus lagi pakai MainLayout 
      <Route
        path="/laporan"
        element={
          <MainLayout>
            <div className="p-4 text-black">Halaman Laporan Cargo</div>
          </MainLayout>
        }
      /> */}
    </Routes>
  )
}

export default App