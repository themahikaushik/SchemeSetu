import { useMemo, useState } from "react";
import "./App.css";

const API = "http://localhost:8080/api/recommendations";

const initialForm = {
  fullName: "", age: "", gender: "", state: "Uttar Pradesh", district: "",
  occupation: "", annualFamilyIncome: "", category: "", area: "",
  isFarmer: "false", disabilityStatus: "false",
  hasAgriculturalLand: "unknown", isBpl: "unknown",
  hasExistingLpgConnection: "unknown", ayushmanBeneficiaryStatus: "unknown",
};

const modules = [
  { id: "find", icon: "⌕", title: "Find Schemes", desc: "Submit your profile manually or upload a PDF." },
  { id: "recommendations", icon: "✦", title: "My Recommendations", desc: "View schemes identified for your profile." },
  { id: "eligibility", icon: "✓", title: "Eligibility Analyzer", desc: "Understand eligibility status and missing information." },
  { id: "compare", icon: "⇄", title: "Compare Schemes", desc: "Compare two recommended schemes side by side." },
];

function App() {
  const [page, setPage] = useState("dashboard");
  const [activeTab, setActiveTab] = useState("manual");
  const [form, setForm] = useState(initialForm);
  const [file, setFile] = useState(null);
  const [profile, setProfile] = useState(null);
  const [results, setResults] = useState(null);
  const [totalRecommendations, setTotalRecommendations] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [compareA, setCompareA] = useState("");
  const [compareB, setCompareB] = useState("");

  const resetResults = () => {
    setResults(null);
    setProfile(null);
    setTotalRecommendations(0);
    setError("");
  };

  const changePage = (next) => {
    setPage(next);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleFormChange = (e) => {
    setForm((old) => ({ ...old, [e.target.name]: e.target.value }));
  };

  const processResponse = async (response) => {
    const data = await response.json();
    if (!response.ok || data.success === false) {
      throw new Error(data.error || `Request failed (${response.status})`);
    }
    if (!Array.isArray(data.recommendations)) {
      throw new Error("Invalid recommendations received from server.");
    }
    let extracted = data.profile ?? null;
    if (typeof extracted === "string") {
      try { extracted = JSON.parse(extracted); } catch { extracted = null; }
    }
    setProfile(extracted);
    setResults(data.recommendations);
    setTotalRecommendations(data.totalRecommendations ?? data.recommendations.length);
    setPage("recommendations");
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    resetResults();
    const payload = {
      ...form,
      age: Number(form.age),
      annualFamilyIncome: Number(form.annualFamilyIncome),
      isFarmer: form.isFarmer === "true",
      disabilityStatus: form.disabilityStatus === "true",
    };
    try {
      await processResponse(await fetch(`${API}/form`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }));
    } catch (err) {
      setError(err.message === "Failed to fetch"
        ? "Backend se connect nahi ho pa raha. Spring Boot port 8080 par start karein."
        : err.message || "Unable to find schemes.");
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0];
    if (selected && !selected.name.toLowerCase().endsWith(".pdf")) {
      setFile(null);
      setError("Please select a PDF file.");
      return;
    }
    setFile(selected || null);
    setError("");
    resetResults();
  };

  const handleAnalyze = async () => {
    if (!file) { setError("Please select your profile PDF first."); return; }
    setLoading(true);
    resetResults();
    const body = new FormData();
    body.append("file", file);
    try {
      await processResponse(await fetch(`${API}/analyze`, { method: "POST", body }));
    } catch (err) {
      setError(err.message === "Failed to fetch"
        ? "Unable to connect to the backend. Please make sure the Spring Boot server is running on port 8080."
        : err.message || "Unable to analyze PDF.");
    } finally {
      setLoading(false);
    }
  };

  const formatStatus = (status) => (status || "NEEDS_MORE_INFORMATION")
    .replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

  const statusClass = (status) => {
    const value = (status || "").toUpperCase();
    if (value === "ELIGIBLE") return "eligible";
    if (value === "NOT_ELIGIBLE") return "not-eligible";
    return "needs-info";
  };

  const missingInfo = (scheme) => {
    const value = scheme.missingInformation ?? scheme.missing_information;
    if (Array.isArray(value)) return value;
    if (typeof value === "string" && value.trim()) return value.split(",").map((x) => x.trim());
    return [];
  };

  const selectedA = useMemo(() => results?.find((x) => String(x.schemeName) === compareA), [results, compareA]);
  const selectedB = useMemo(() => results?.find((x) => String(x.schemeName) === compareB), [results, compareB]);

  const startAgain = () => {
    resetResults();
    setFile(null);
    setForm(initialForm);
    setActiveTab("manual");
    setPage("find");
  };

  const renderSchemeCard = (scheme, index) => (
    <article className="scheme-card" key={`${scheme.schemeName || "scheme"}-${index}`}>
      <div className="scheme-card-top">
        <span className="eyebrow">SCHEME {String(index + 1).padStart(2, "0")}</span>
        <span className={`status-pill ${statusClass(scheme.status)}`}>{formatStatus(scheme.status)}</span>
      </div>
      <h3>{scheme.schemeName || "Government Scheme"}</h3>
      <p className="muted">{scheme.description || "Review the official scheme information for details."}</p>
      {scheme.reason && <div className="detail-block"><b>Why this recommendation?</b><p>{scheme.reason}</p></div>}
      <div className="detail-block"><b>Benefits</b><p>{scheme.benefits || "Refer to the official scheme website."}</p></div>
      <div className="detail-block"><b>Eligibility criteria</b><p>{scheme.eligibility || "Verify the latest official eligibility criteria."}</p></div>
      {missingInfo(scheme).length > 0 && <div className="detail-block gap-block"><b>Information still required</b><ul>{missingInfo(scheme).map((item, i) => <li key={i}>{item}</li>)}</ul></div>}
      {scheme.nextStep && <div className="detail-block"><b>Recommended next step</b><p>{scheme.nextStep}</p></div>}
      {scheme.notice && <p className="notice">{scheme.notice}</p>}
      {scheme.officialWebsite && <a className="text-link" href={scheme.officialWebsite} target="_blank" rel="noreferrer">Visit official website ↗</a>}
    </article>
  );

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => changePage("dashboard")}><span className="brand-mark">S</span><span>Scheme<span className="brand-green">Setu</span></span></button>
        <div className="side-label">WORKSPACE</div>
        <button className={`side-link ${page === "dashboard" ? "selected" : ""}`} onClick={() => changePage("dashboard")}><span>▦</span> Dashboard</button>
        <button className={`side-link ${page === "find" ? "selected" : ""}`} onClick={() => changePage("find")}><span>⌕</span> Find Schemes</button>
        <button className={`side-link ${page === "recommendations" ? "selected" : ""}`} onClick={() => changePage("recommendations")}><span>✦</span> My Recommendations</button>
        <button className={`side-link ${page === "eligibility" ? "selected" : ""}`} onClick={() => changePage("eligibility")}><span>✓</span> Eligibility Analyzer</button>
        <button className={`side-link ${page === "compare" ? "selected" : ""}`} onClick={() => changePage("compare")}><span>⇄</span> Compare Schemes</button>
        <div className="sidebar-bottom">
          <div className="help-card"><span className="help-icon">✧</span><b>Need guidance?</b><p>Review scheme details and always verify eligibility on the official portal.</p></div>
          <div className="sidebar-foot">✦ Empowering citizens through technology</div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div><span className="top-kicker">GOVERNMENT SCHEME DISCOVERY</span><h2>{({dashboard:"Dashboard",find:"Find Schemes",recommendations:"My Recommendations",eligibility:"Eligibility Analyzer",compare:"Compare Schemes"})[page]}</h2></div>
          <button className="top-cta" onClick={() => changePage("find")}>Find a Scheme <span>↗</span></button>
        </header>

        {page === "dashboard" && <main className="page-content">
          <section className="welcome-banner">
            <img src="/scheme-hero.png" alt="Indian government building and national tricolour" />
            <div className="banner-overlay"></div>
            <div className="banner-content">
              <span className="banner-tag">✦ AI-POWERED CITIZEN ASSISTANCE</span>
              <h1>Discover schemes.<br /><em>Unlock opportunities.</em></h1>
              <p>Find government welfare schemes that may match your personal and family profile.</p>
              <button className="banner-button" onClick={() => changePage("find")}>Get Started <span>→</span></button>
            </div>
          </section>

          <section className="stats-row">
            <div className="stat-box"><span className="stat-icon">▤</span><div><strong>{totalRecommendations}</strong><small>Recommendations found</small></div></div>
            <div className="stat-box"><span className="stat-icon">✓</span><div><strong>{results?.filter((s) => (s.status || "").toUpperCase() === "ELIGIBLE").length || 0}</strong><small>Marked eligible</small></div></div>
            <div className="stat-box"><span className="stat-icon">⌕</span><div><strong>{results ? "1" : "0"}</strong><small>Profile analyses</small></div></div>
          </section>

          <section className="section-block">
            <div className="section-title"><div><span className="eyebrow">YOUR WORKSPACE</span><h2>Explore modules</h2><p>Choose what you would like to do next.</p></div></div>
            <div className="module-grid">
              {modules.map((m) => <button className="module-card" key={m.id} onClick={() => changePage(m.id)}>
                <span className="module-icon">{m.icon}</span><span className="module-arrow">↗</span><h3>{m.title}</h3><p>{m.desc}</p><span className="module-open">Open module <b>→</b></span>
              </button>)}
            </div>
          </section>
          <section className="trust-strip"><span>✓</span><p><b>Important:</b> SchemeSetu provides preliminary, AI-assisted discovery. Final eligibility and approval are decided by the relevant government department.</p></section>
        </main>}

        {page === "find" && <main className="page-content narrow-content">
          <div className="page-intro"><span className="eyebrow">PERSONALIZED DISCOVERY</span><h1>Find schemes made for you</h1><p>Enter your details or upload a profile PDF to discover potentially relevant schemes.</p></div>
          <div className="tab-switch"><button className={activeTab === "manual" ? "active" : ""} onClick={() => {setActiveTab("manual"); setError("");}}>Fill details manually</button><button className={activeTab === "pdf" ? "active" : ""} onClick={() => {setActiveTab("pdf"); setError("");}}>Upload profile PDF</button></div>
          {activeTab === "manual" ? <form className="panel form-panel" onSubmit={handleManualSubmit}>
            <div className="panel-heading"><span className="module-icon">✎</span><div><h3>Applicant information</h3><p>Fields marked * are required.</p></div></div>
            <div className="form-grid">
              <label>Full name *<input name="fullName" value={form.fullName} onChange={handleFormChange} required placeholder="Enter full name" /></label>
              <label>Age *<input type="number" min="1" max="120" name="age" value={form.age} onChange={handleFormChange} required placeholder="Your age" /></label>
              <label>Gender *<select name="gender" value={form.gender} onChange={handleFormChange} required><option value="">Select gender</option><option>Male</option><option>Female</option><option>Other</option></select></label>
              <label>State *<select name="state" value={form.state} onChange={handleFormChange} required>{["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Delhi"].map((s)=><option key={s}>{s}</option>)}</select></label>
              <label>District *<input name="district" value={form.district} onChange={handleFormChange} required placeholder="Enter district" /></label>
              <label>Occupation *<select name="occupation" value={form.occupation} onChange={handleFormChange} required><option value="">Select occupation</option>{["Farmer","Student","Self Employed","Private Employee","Government Employee","Unemployed","Business","Other"].map((x)=><option key={x}>{x}</option>)}</select></label>
              <label>Annual family income (₹) *<input type="number" min="0" name="annualFamilyIncome" value={form.annualFamilyIncome} onChange={handleFormChange} required placeholder="e.g. 150000" /></label>
              <label>Category *<select name="category" value={form.category} onChange={handleFormChange} required><option value="">Select category</option>{["General","OBC","SC","ST","EWS"].map((x)=><option key={x}>{x}</option>)}</select></label>
              <label>Area type *<select name="area" value={form.area} onChange={handleFormChange} required><option value="">Select area</option><option>Rural</option><option>Urban</option></select></label>
              <label>Are you a farmer? *<select name="isFarmer" value={form.isFarmer} onChange={handleFormChange}><option value="false">No</option><option value="true">Yes</option></select></label>
              <label>Person with disability? *<select name="disabilityStatus" value={form.disabilityStatus} onChange={handleFormChange}><option value="false">No</option><option value="true">Yes</option></select></label>
              <label>Agricultural land ownership<select name="hasAgriculturalLand" value={form.hasAgriculturalLand} onChange={handleFormChange}><option value="unknown">Not sure / not provided</option><option value="true">Yes</option><option value="false">No</option></select></label>
              <label>BPL / eligible poor household<select name="isBpl" value={form.isBpl} onChange={handleFormChange}><option value="unknown">Not sure / not provided</option><option value="true">Yes</option><option value="false">No</option></select></label>
              <label>Existing LPG connection<select name="hasExistingLpgConnection" value={form.hasExistingLpgConnection} onChange={handleFormChange}><option value="unknown">Not sure / not provided</option><option value="true">Yes</option><option value="false">No</option></select></label>
              <label>Ayushman beneficiary status<select name="ayushmanBeneficiaryStatus" value={form.ayushmanBeneficiaryStatus} onChange={handleFormChange}><option value="unknown">Not checked / not sure</option><option value="true">Yes, verified</option><option value="false">No / not listed</option></select></label>
            </div>
            {error && <div className="error-box" role="alert">{error}</div>}
            <button className="primary-action" disabled={loading}>{loading ? "Finding your schemes..." : "Find my schemes →"}</button>
            <p className="privacy-note">Your information is used to evaluate available scheme criteria.</p>
          </form> : <div className="panel upload-panel">
            <div className="upload-symbol">↑</div><h3>Upload your profile PDF</h3><p>Select a readable PDF containing your personal details, income and occupation.</p>
            <label className="file-picker" htmlFor="profile-file">Choose PDF</label><input id="profile-file" type="file" accept=".pdf,application/pdf" onChange={handleFileChange} />
            {file && <div className="file-selected">▤ {file.name} <small>{(file.size/1024).toFixed(1)} KB</small></div>}
            {error && <div className="error-box" role="alert">{error}</div>}
            <button className="primary-action" onClick={handleAnalyze} disabled={loading || !file}>{loading ? "Analyzing profile..." : "Analyze my profile →"}</button>
            <p className="privacy-note">Only PDF files are supported.</p>
          </div>}
        </main>}

        {page === "recommendations" && <main className="page-content">
          <div className="page-intro"><span className="eyebrow">YOUR PERSONALIZED REPORT</span><h1>My recommendations</h1><p>Review the schemes evaluated using your profile.</p></div>
          {!results ? <div className="empty-state"><span>✦</span><h3>No recommendations yet</h3><p>Submit your profile first to see relevant scheme suggestions here.</p><button className="primary-action" onClick={() => changePage("find")}>Find schemes →</button></div> : <>
            {profile && <div className="panel applicant-panel"><div><span className="eyebrow">APPLICANT PROFILE</span><h3>{profile.fullName || "Applicant"}</h3></div><div className="applicant-facts"><span><b>Age</b>{profile.age ?? "—"}</span><span><b>Location</b>{[profile.district,profile.state].filter(Boolean).join(", ") || "—"}</span><span><b>Occupation</b>{profile.occupation || "—"}</span><span><b>Annual income</b>{profile.annualFamilyIncome != null ? `₹${Number(profile.annualFamilyIncome).toLocaleString("en-IN")}` : "—"}</span><span><b>Category</b>{profile.category || "—"}</span></div></div>}
            <div className="result-summary"><strong>{totalRecommendations}</strong><span>potentially relevant schemes identified</span><button className="outline-action" onClick={startAgain}>New analysis ↻</button></div>
            {results.length ? <div className="scheme-grid">{results.map(renderSchemeCard)}</div> : <div className="empty-state"><h3>No schemes returned</h3><p>Check the profile details and try again.</p></div>}
            <p className="disclaimer">These recommendations are preliminary and do not guarantee eligibility or approval. Confirm current rules with the relevant government department.</p>
          </>}
        </main>}

        {page === "eligibility" && <main className="page-content">
          <div className="page-intro"><span className="eyebrow">UNDERSTAND YOUR STATUS</span><h1>Eligibility analyzer</h1><p>See which recommendations are marked eligible and what information may still be needed.</p></div>
          {!results ? <div className="empty-state"><span>✓</span><h3>Analyze a profile to begin</h3><p>Your eligibility overview will appear here after scheme recommendations are generated.</p><button className="primary-action" onClick={() => changePage("find")}>Analyze my profile →</button></div> : <><div className="eligibility-summary">
            {["ELIGIBLE","NEEDS_MORE_INFORMATION","NOT_ELIGIBLE"].map((s) => <div className="eligibility-count" key={s}><strong>{results.filter((x)=>(x.status||"").toUpperCase()===s).length}</strong><span className={`status-pill ${statusClass(s)}`}>{formatStatus(s)}</span></div>)}
          </div><div className="scheme-grid">{results.map((s,i)=><article className="scheme-card" key={i}><span className={`status-pill ${statusClass(s.status)}`}>{formatStatus(s.status)}</span><h3>{s.schemeName || "Government Scheme"}</h3><p className="muted">{s.reason || s.eligibility || "Review the official eligibility rules."}</p>{missingInfo(s).length > 0 ? <div className="detail-block gap-block"><b>Information to check</b><ul>{missingInfo(s).map((x,j)=><li key={j}>{x}</li>)}</ul></div> : <p className="success-note">No additional information was listed by the recommendation service.</p>}</article>)}</div></>}
        </main>}

        {page === "compare" && <main className="page-content">
          <div className="page-intro"><span className="eyebrow">SIDE-BY-SIDE VIEW</span><h1>Compare schemes</h1><p>Select two recommendations to compare their benefits, eligibility and next steps.</p></div>
          {!results || results.length < 2 ? <div className="empty-state"><span>⇄</span><h3>Two recommendations are needed</h3><p>Run a profile analysis that returns at least two schemes. They will appear here for comparison.</p><button className="primary-action" onClick={() => changePage("find")}>Find schemes →</button></div> : <>
            <div className="compare-selectors panel"><label>First scheme<select value={compareA} onChange={(e)=>setCompareA(e.target.value)}><option value="">Choose a scheme</option>{results.map((s,i)=><option key={i} value={s.schemeName}>{s.schemeName}</option>)}</select></label><label>Second scheme<select value={compareB} onChange={(e)=>setCompareB(e.target.value)}><option value="">Choose another scheme</option>{results.map((s,i)=><option key={i} value={s.schemeName} disabled={s.schemeName===compareA}>{s.schemeName}</option>)}</select></label></div>
            {selectedA && selectedB && <div className="comparison-grid">{[selectedA,selectedB].map((s,i)=><article className="scheme-card" key={i}><span className="eyebrow">OPTION {i+1}</span><h3>{s.schemeName}</h3><span className={`status-pill ${statusClass(s.status)}`}>{formatStatus(s.status)}</span><div className="detail-block"><b>Description</b><p>{s.description || "Not provided"}</p></div><div className="detail-block"><b>Benefits</b><p>{s.benefits || "Not provided"}</p></div><div className="detail-block"><b>Eligibility</b><p>{s.eligibility || "Not provided"}</p></div><div className="detail-block"><b>Additional information</b><p>{missingInfo(s).join(", ") || "None listed"}</p></div>{s.officialWebsite && <a className="text-link" href={s.officialWebsite} target="_blank" rel="noreferrer">Official website ↗</a>}</article>)}</div>}
          </>}
        </main>}
        <footer className="main-footer"><span>© 2026 SchemeSetu</span><span>Made with ♥ in India</span><button onClick={() => window.scrollTo({top:0,behavior:"smooth"})}>Back to top ↑</button></footer>
      </div>
    </div>
  );
}

export default App;
