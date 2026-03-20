const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();

// ==========================================
// MIDDLEWARE
// ==========================================
app.use(cors({
  origin: [
    'http://localhost:3000',
    'https://kos-berkat-frontend.vercel.app/',  // Ganti dengan URL Vercel kamu nanti
    /\.vercel\.app$/
  ],
  credentials: true
}));
app.use(express.json());

// ==========================================
// BUAT FOLDER UPLOADS OTOMATIS
// ==========================================
const uploadsDir = path.join(__dirname, 'uploads');
const fotoDir = path.join(uploadsDir, 'foto');
const ktpDir = path.join(uploadsDir, 'ktp');
const logoDir = path.join(uploadsDir, 'logo');

[uploadsDir, fotoDir, ktpDir, logoDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log('📁 Folder dibuat:', dir);
  }
});

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ==========================================
// MULTER CONFIG
// ==========================================
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    if (file.fieldname === 'foto_ktp') {
      cb(null, ktpDir);
    } else if (file.fieldname === 'foto_penghuni') {
      cb(null, fotoDir);
    } else if (file.fieldname === 'logo') {
      cb(null, logoDir);
    } else {
      cb(null, uploadsDir);
    }
  },
  filename: function (req, file, cb) {
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, file.fieldname + '-' + uniqueName + ext);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Hanya file gambar JPG/PNG/WEBP!'), false);
    }
  }
});

// ==========================================
// KONEKSI MONGODB (Atlas / Local)
// ==========================================
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/kos-berkat';

mongoose.connect(MONGODB_URI)
  .then(() => console.log('✅ MongoDB Connected'))
  .catch(err => console.error('❌ MongoDB Error:', err));

// ==========================================
// SCHEMA & MODEL
// ==========================================
const settingSchema = new mongoose.Schema({
  nama_kos: { type: String, default: 'Kos Berkat' },
  alamat_kos: { type: String, default: '' },
  no_hp_pemilik: { type: String, default: '' },
  logo: { type: String, default: '' }
}, { timestamps: true });

const kamarSchema = new mongoose.Schema({
  nomor_kamar: { type: String, required: true, unique: true },
  lantai: { type: Number, default: 1 },
  harga_sewa: { type: Number, default: 0 },
  status: { type: String, enum: ['kosong', 'terisi'], default: 'kosong' },
  penghuni_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Penghuni', default: null }
}, { timestamps: true });

const penghuniSchema = new mongoose.Schema({
  nama_lengkap: { type: String, required: true },
  no_hp: { type: String, default: '' },
  tanggal_masuk: { type: Date, default: Date.now },
  asal_kota: { type: String, default: '' },
  kampus: { type: String, default: '' },
  fakultas: { type: String, default: '' },
  no_ktp: { type: String, default: '' },
  foto_penghuni: { type: String, default: '' },
  foto_ktp: { type: String, default: '' },
  nomor_kamar: { type: String, required: true },
  kamar_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Kamar', required: true },
  status: { type: String, enum: ['aktif', 'keluar'], default: 'aktif' },
  tanggal_keluar: { type: Date, default: null }
}, { timestamps: true });

const pembayaranSchema = new mongoose.Schema({
  penghuni_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Penghuni', required: true },
  nama_penghuni: { type: String, required: true },
  nomor_kamar: { type: String, required: true },
  tanggal_bayar: { type: Date, default: Date.now },
  jumlah_bayar: { type: Number, required: true },
  bulan_bayar: { type: String, required: true },
  tahun_bayar: { type: Number, required: true },
  metode_bayar: { type: String, enum: ['cash', 'transfer'], default: 'cash' },
  no_kwitansi: { type: String, default: '' },
  keterangan: { type: String, default: '' }
}, { timestamps: true });

const keteranganSchema = new mongoose.Schema({
  penghuni_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Penghuni', required: true },
  nama_penghuni: { type: String },
  nomor_kamar: { type: String },
  isi_keterangan: { type: String, required: true },
  tanggal: { type: Date, default: Date.now }
}, { timestamps: true });

const Setting = mongoose.model('Setting', settingSchema);
const Kamar = mongoose.model('Kamar', kamarSchema);
const Penghuni = mongoose.model('Penghuni', penghuniSchema);
const Pembayaran = mongoose.model('Pembayaran', pembayaranSchema);
const Keterangan = mongoose.model('Keterangan', keteranganSchema);

// ==========================================
// INISIALISASI DATA AWAL
// ==========================================
async function initializeData() {
  try {
    const settingCount = await Setting.countDocuments();
    if (settingCount === 0) {
      await Setting.create({
        nama_kos: 'Kos Berkat',
        alamat_kos: 'Jl. Contoh No. 123',
        no_hp_pemilik: '08123456789'
      });
      console.log('✅ Setting kos dibuat');
    }

    const kamarCount = await Kamar.countDocuments();
    if (kamarCount === 0) {
      const kamarData = [];
      for (let i = 1; i <= 20; i++) {
        kamarData.push({
          nomor_kamar: String(i),
          lantai: i <= 10 ? 1 : 2,
          harga_sewa: 500000,
          status: 'kosong',
          penghuni_id: null
        });
      }
      await Kamar.insertMany(kamarData);
      console.log('✅ 20 Kamar dibuat');
    }
    console.log('✅ Data awal siap!');
  } catch (error) {
    console.error('❌ Error init:', error);
  }
}

// ==========================================
// API ROUTES - SETTING
// ==========================================
app.get('/api/setting', async (req, res) => {
  try {
    let setting = await Setting.findOne();
    if (!setting) setting = await Setting.create({ nama_kos: 'Kos Berkat' });
    res.json(setting);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.put('/api/setting', upload.single('logo'), async (req, res) => {
  try {
    const updateData = {
      nama_kos: req.body.nama_kos,
      alamat_kos: req.body.alamat_kos,
      no_hp_pemilik: req.body.no_hp_pemilik
    };
    if (req.file) {
      const oldSetting = await Setting.findOne();
      if (oldSetting && oldSetting.logo) {
        const oldPath = path.join(__dirname, oldSetting.logo);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      updateData.logo = '/uploads/logo/' + req.file.filename;
    }
    const setting = await Setting.findOneAndUpdate({}, updateData, { new: true, upsert: true });
    res.json(setting);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// ==========================================
// API ROUTES - KAMAR
// ==========================================
app.get('/api/kamar', async (req, res) => {
  try {
    const kamars = await Kamar.find()
      .populate('penghuni_id', 'nama_lengkap foto_penghuni no_hp')
      .sort({ nomor_kamar: 1 });
    res.json(kamars);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.get('/api/kamar/:id', async (req, res) => {
  try {
    const kamar = await Kamar.findById(req.params.id).populate('penghuni_id');
    if (!kamar) return res.status(404).json({ message: 'Kamar tidak ditemukan' });
    res.json(kamar);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.put('/api/kamar/:id', async (req, res) => {
  try {
    const kamar = await Kamar.findByIdAndUpdate(
      req.params.id,
      { harga_sewa: req.body.harga_sewa },
      { new: true }
    );
    res.json(kamar);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// ==========================================
// API ROUTES - PENGHUNI
// ==========================================
app.get('/api/penghuni', async (req, res) => {
  try {
    const penghunis = await Penghuni.find({ status: 'aktif' }).sort({ createdAt: -1 });
    res.json(penghunis);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.get('/api/penghuni/:id', async (req, res) => {
  try {
    const penghuni = await Penghuni.findById(req.params.id);
    if (!penghuni) return res.status(404).json({ message: 'Penghuni tidak ditemukan' });
    res.json(penghuni);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/penghuni', upload.fields([
  { name: 'foto_penghuni', maxCount: 1 },
  { name: 'foto_ktp', maxCount: 1 }
]), async (req, res) => {
  try {
    const kamar = await Kamar.findById(req.body.kamar_id);
    if (!kamar) return res.status(404).json({ message: 'Kamar tidak ditemukan' });
    if (kamar.status === 'terisi') return res.status(400).json({ message: 'Kamar sudah terisi!' });

    const penghuniData = {
      nama_lengkap: req.body.nama_lengkap,
      no_hp: req.body.no_hp,
      tanggal_masuk: req.body.tanggal_masuk || new Date(),
      asal_kota: req.body.asal_kota,
      kampus: req.body.kampus,
      fakultas: req.body.fakultas,
      no_ktp: req.body.no_ktp,
      nomor_kamar: kamar.nomor_kamar,
      kamar_id: kamar._id
    };

    if (req.files && req.files['foto_penghuni']) {
      penghuniData.foto_penghuni = '/uploads/foto/' + req.files['foto_penghuni'][0].filename;
    }
    if (req.files && req.files['foto_ktp']) {
      penghuniData.foto_ktp = '/uploads/ktp/' + req.files['foto_ktp'][0].filename;
    }

    const penghuni = new Penghuni(penghuniData);
    const saved = await penghuni.save();

    await Kamar.findByIdAndUpdate(kamar._id, { status: 'terisi', penghuni_id: saved._id });

    console.log('✅ Penghuni baru:', saved.nama_lengkap);
    res.status(201).json(saved);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.put('/api/penghuni/:id', upload.fields([
  { name: 'foto_penghuni', maxCount: 1 },
  { name: 'foto_ktp', maxCount: 1 }
]), async (req, res) => {
  try {
    const updateData = {
      nama_lengkap: req.body.nama_lengkap,
      no_hp: req.body.no_hp,
      tanggal_masuk: req.body.tanggal_masuk,
      asal_kota: req.body.asal_kota,
      kampus: req.body.kampus,
      fakultas: req.body.fakultas,
      no_ktp: req.body.no_ktp
    };

    if (req.files && req.files['foto_penghuni']) {
      const old = await Penghuni.findById(req.params.id);
      if (old && old.foto_penghuni) {
        const oldPath = path.join(__dirname, old.foto_penghuni);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      updateData.foto_penghuni = '/uploads/foto/' + req.files['foto_penghuni'][0].filename;
    }
    if (req.files && req.files['foto_ktp']) {
      const old = await Penghuni.findById(req.params.id);
      if (old && old.foto_ktp) {
        const oldPath = path.join(__dirname, old.foto_ktp);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }
      updateData.foto_ktp = '/uploads/ktp/' + req.files['foto_ktp'][0].filename;
    }

    const penghuni = await Penghuni.findByIdAndUpdate(req.params.id, updateData, { new: true });
    if (!penghuni) return res.status(404).json({ message: 'Penghuni tidak ditemukan' });
    res.json(penghuni);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.put('/api/penghuni/:id/keluar', async (req, res) => {
  try {
    const penghuni = await Penghuni.findById(req.params.id);
    if (!penghuni) return res.status(404).json({ message: 'Penghuni tidak ditemukan' });

    penghuni.status = 'keluar';
    penghuni.tanggal_keluar = new Date();
    await penghuni.save();

    await Kamar.findByIdAndUpdate(penghuni.kamar_id, { status: 'kosong', penghuni_id: null });

    console.log('👋 Penghuni keluar:', penghuni.nama_lengkap);
    res.json({ message: `${penghuni.nama_lengkap} telah keluar dari Kamar ${penghuni.nomor_kamar}` });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.delete('/api/penghuni/:id', async (req, res) => {
  try {
    const penghuni = await Penghuni.findById(req.params.id);
    if (!penghuni) return res.status(404).json({ message: 'Penghuni tidak ditemukan' });

    if (penghuni.foto_penghuni) {
      const p = path.join(__dirname, penghuni.foto_penghuni);
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    if (penghuni.foto_ktp) {
      const p = path.join(__dirname, penghuni.foto_ktp);
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }

    if (penghuni.status === 'aktif') {
      await Kamar.findByIdAndUpdate(penghuni.kamar_id, { status: 'kosong', penghuni_id: null });
    }

    await Pembayaran.deleteMany({ penghuni_id: penghuni._id });
    await Keterangan.deleteMany({ penghuni_id: penghuni._id });
    await Penghuni.findByIdAndDelete(req.params.id);

    res.json({ message: 'Data penghuni berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ==========================================
// API ROUTES - PEMBAYARAN
// ==========================================
app.get('/api/pembayaran', async (req, res) => {
  try {
    const payments = await Pembayaran.find().sort({ createdAt: -1 });
    res.json(payments);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.get('/api/pembayaran/penghuni/:penghuniId', async (req, res) => {
  try {
    const payments = await Pembayaran.find({ penghuni_id: req.params.penghuniId })
      .sort({ tahun_bayar: -1, createdAt: -1 });
    res.json(payments);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.get('/api/pembayaran/:id', async (req, res) => {
  try {
    const payment = await Pembayaran.findById(req.params.id);
    if (!payment) return res.status(404).json({ message: 'Data tidak ditemukan' });
    res.json(payment);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/pembayaran', async (req, res) => {
  try {
    const count = await Pembayaran.countDocuments();
    const noKwitansi = 'KW-' + String(count + 1).padStart(5, '0');

    const payment = new Pembayaran({
      ...req.body,
      no_kwitansi: noKwitansi
    });
    const saved = await payment.save();
    console.log('💰 Pembayaran:', saved.nama_penghuni);
    res.status(201).json(saved);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.delete('/api/pembayaran/:id', async (req, res) => {
  try {
    await Pembayaran.findByIdAndDelete(req.params.id);
    res.json({ message: 'Pembayaran berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ==========================================
// API ROUTES - KETERANGAN
// ==========================================
app.get('/api/keterangan/penghuni/:penghuniId', async (req, res) => {
  try {
    const notes = await Keterangan.find({ penghuni_id: req.params.penghuniId })
      .sort({ tanggal: -1 });
    res.json(notes);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post('/api/keterangan', async (req, res) => {
  try {
    const note = new Keterangan(req.body);
    const saved = await note.save();
    res.status(201).json(saved);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.delete('/api/keterangan/:id', async (req, res) => {
  try {
    await Keterangan.findByIdAndDelete(req.params.id);
    res.json({ message: 'Keterangan berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ==========================================
// TEST & HEALTH CHECK
// ==========================================
app.get('/', (req, res) => {
  res.json({ status: 'OK', message: '🏠 Kos Berkat API Running!' });
});

app.get('/api/test', (req, res) => {
  res.json({ status: 'OK', message: '🚀 Server Kos Berkat berjalan!' });
});

// ==========================================
// ERROR HANDLER
// ==========================================
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ message: 'Error upload: ' + err.message });
  }
  if (err) return res.status(400).json({ message: err.message });
  next();
});

// ==========================================
// START SERVER
// ==========================================
const PORT = process.env.PORT || 5000;
app.listen(PORT, async () => {
  console.log('');
  console.log('🏠 ================================');
  console.log('🏠  KOS BERKAT - Management System');
  console.log('🏠 ================================');
  console.log(`🚀 Server: http://localhost:${PORT}`);
  console.log(`🧪 Test: http://localhost:${PORT}/api/test`);
  console.log('');
  await initializeData();
});
