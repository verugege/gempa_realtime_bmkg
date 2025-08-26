// Inisialisasi peta
const map = L.map('map').setView([-2.5, 118], 5);

// Basemap
const esriSat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
  attribution: '© Esri'
});
const esriTopo = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', {
  attribution: '© Esri'
});
const esriStd = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
  attribution: '© Esri'
});
const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '© OpenStreetMap contributors'
});
osm.addTo(map);

const baseMaps = {
  "OpenStreetMap": osm,
  "Esri Satellite": esriSat,
  "Esri Topo": esriTopo,
  "Esri Standard": esriStd
};
L.control.layers(baseMaps).addTo(map);

// Layer grup gempa
let gempaLayer = L.layerGroup().addTo(map);

// Warna kedalaman
function getColor(depth) {
  if (depth <= 70) return "red";        // Dangkal
  else if (depth <= 300) return "yellow"; // Menengah
  else return "green";                  // Dalam
}

// Helper: buat filename shakemap langsung dari field WIB
function buildShakemapFile(g) {
  // Contoh: "25 Agu 2025" + "17:19:15 WIB"
  const monthMap = {
    Jan:'01', Feb:'02', Mar:'03', Apr:'04', Mei:'05', Jun:'06',
    Jul:'07', Agu:'08', Sep:'09', Okt:'10', Nov:'11', Des:'12'
  };

  const [tgl, bln, thn] = g.Tanggal.split(" ");  // ["25","Agu","2025"]
  const day = String(tgl).padStart(2, "0");
  const MM = monthMap[bln];

  // Ambil jam tanpa "WIB"
  const jamOnly = g.Jam.split(" ")[0]; // "17:19:15"
  const [hh, mm, ss] = jamOnly.split(":");

  return `${thn}${MM}${day}${hh}${mm}${ss}.mmi.jpg`;
}


// Load data
let allGempa = [];

function loadData() {
  fetch("https://data.bmkg.go.id/DataMKG/TEWS/gempadirasakan.json")
    .then(res => res.json())
    .then(data => {
      allGempa = data.Infogempa.gempa;
      renderGempa();
    })
    .catch(err => console.error("Gagal fetch data BMKG:", err));
}

// Render gempa sesuai filter
function renderGempa() {
  gempaLayer.clearLayers();

  const timeVal = document.getElementById("timeFilter").value;
  const depthVal = document.getElementById("depthFilter").value;
  const magVal = parseFloat(document.getElementById("magFilter").value);

  const now = new Date();

  allGempa.forEach(g => {
    const coords = g.Coordinates.split(",");
    const lat = parseFloat(coords[0]);
    const lon = parseFloat(coords[1]);
    const mag = parseFloat(g.Magnitude);
    const depth = parseFloat(g.Kedalaman.replace(" km", ""));
    const date = new Date(g.DateTime);

    // Filter waktu
    if (timeVal !== "all") {
      const days = parseInt(timeVal);
      const diffDays = (now - date) / (1000 * 3600 * 24);
      if (diffDays > days) return;
    }

    // Filter kedalaman
    if (depthVal === "shallow" && depth > 70) return;
    if (depthVal === "medium" && (depth <= 70 || depth > 300)) return;
    if (depthVal === "deep" && depth <= 300) return;

    // Filter magnitude
    if (mag < magVal) return;

    // Radius kecilkan
    const radius = mag * 5000;

    // Buat URL shakemap
    const shakemapFile = buildShakemapFile(g);
    const shakemapUrl = `https://static.bmkg.go.id/${shakemapFile}`;

    // Popup dengan fallback shakemap
    const popupContent = `
      <b>${g.Wilayah}</b><br/>
      Magnitudo: ${mag}<br/>
      Kedalaman: ${g.Kedalaman}<br/>
      Tanggal: ${g.Tanggal} ${g.Jam}<br/>
      Dirasakan: ${g.Dirasakan}<br/>
      <div style="margin-top:5px">
        <img src="${shakemapUrl}" alt="Shakemap" width="250"
             onerror="this.style.display='none'; this.insertAdjacentHTML('afterend','<p><i>Shakemap belum tersedia</i></p>');"/>
      </div>
    `;

    L.circle([lat, lon], {
      radius: radius,
      color: getColor(depth),
      fillColor: getColor(depth),
      fillOpacity: 0.6
    }).bindPopup(popupContent).addTo(gempaLayer);
  });
}

// Event filter
document.getElementById("applyFilter").addEventListener("click", renderGempa);

// Jalankan pertama kali
loadData();

// Legend
const legend = L.control({ position: "bottomright" });
legend.onAdd = function () {
  const div = L.DomUtil.create("div", "legend");
  div.innerHTML = `
    <b>Kedalaman Gempa</b><br/>
    <i style="background:red"></i> Dangkal (0–70 km)<br/>
    <i style="background:yellow"></i> Menengah (70–300 km)<br/>
    <i style="background:green"></i> Dalam (>300 km)<br/>
  `;
  return div;
};
legend.addTo(map);

