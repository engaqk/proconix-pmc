"use client";

import { useEffect, useState, useRef } from "react";
import { collection, query, orderBy, onSnapshot, getDocs, deleteDoc, doc } from "firebase/firestore";
import { db } from "../../lib/firebase";

export default function AdminDashboard() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submissions, setSubmissions] = useState<any[]>([]);

  const [broadcastSubject, setBroadcastSubject] = useState("");
  const [broadcastMessage, setBroadcastMessage] = useState("");
  const [scheduledDate, setScheduledDate] = useState("");
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [broadcastResult, setBroadcastResult] = useState({ type: "", message: "" });
  const [showBroadcast, setShowBroadcast] = useState(false);
  const [showAnonymous, setShowAnonymous] = useState(false);
  const [emailQuota, setEmailQuota] = useState<{ limit: number, used: number, remaining: number } | null>(null);
  const [selectedEmails, setSelectedEmails] = useState<string[]>([]);
  const hasInitializedSelection = useRef(false);

  const fetchQuota = async () => {
    try {
      const res = await fetch('/api/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: 'admin53', action: 'getQuota' })
      });
      const data = await res.json();
      if (res.ok && data.quota) setEmailQuota(data.quota);
    } catch (e) {
      console.error('Failed to fetch quota', e);
    }
  };

  const [scheduledBroadcasts, setScheduledBroadcasts] = useState<any[]>([]);
  const [showScheduledHistory, setShowScheduledHistory] = useState(false);
  const [editingBroadcast, setEditingBroadcast] = useState<any | null>(null);
  const [editSubject, setEditSubject] = useState("");
  const [editMessage, setEditMessage] = useState("");
  const [editScheduledAt, setEditScheduledAt] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editResult, setEditResult] = useState({ type: "", message: "" });

  // Automated Prospect Outreach (10/day) state
  const [outreachStatus, setOutreachStatus] = useState<{
    enabled: boolean;
    dailyLimit: number;
    lastRunAt: string | null;
    totalSent: number;
    pendingCount: number;
    recentSent: any[];
  } | null>(null);
  const [isOutreachRunning, setIsOutreachRunning] = useState(false);
  const [outreachFeedback, setOutreachFeedback] = useState<{ type: string; message: string }>({ type: "", message: "" });

  const fetchOutreachStatus = async () => {
    try {
      const res = await fetch('/api/cron/prospect-outreach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: 'admin53', action: 'getStatus' })
      });
      const data = await res.json();
      if (res.ok && data.success) setOutreachStatus(data);
    } catch (e) {
      console.error('Failed to fetch outreach status', e);
    }
  };

  const handleToggleOutreach = async () => {
    if (!outreachStatus) return;
    try {
      const res = await fetch('/api/cron/prospect-outreach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: 'admin53', action: 'toggle', enabled: !outreachStatus.enabled })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setOutreachStatus({ ...outreachStatus, enabled: data.enabled });
        setOutreachFeedback({
          type: 'success',
          message: data.enabled ? 'Automated Prospect Outreach ENABLED (10 emails/day).' : 'Automated Prospect Outreach DISABLED.'
        });
      }
    } catch (e) {
      setOutreachFeedback({ type: 'error', message: 'Failed to toggle outreach module.' });
    }
  };

  const handleRunOutreachNow = async () => {
    setIsOutreachRunning(true);
    setOutreachFeedback({ type: "", message: "" });
    try {
      const res = await fetch('/api/cron/prospect-outreach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: 'admin53', action: 'runNow' })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.skipped) {
          setOutreachFeedback({ type: 'error', message: data.reason || 'Outreach is disabled.' });
        } else {
          setOutreachFeedback({ type: 'success', message: `Sent ${data.sentCount} branded prospect emails from info@proconixpmc.com.` });
        }
        await fetchOutreachStatus();
      } else {
        setOutreachFeedback({ type: 'error', message: data.error || 'Failed to run outreach.' });
      }
    } catch (e) {
      setOutreachFeedback({ type: 'error', message: 'Network error running outreach.' });
    } finally {
      setIsOutreachRunning(false);
    }
  };

  useEffect(() => {
    if (isLoggedIn) {
      fetchOutreachStatus();
    }
  }, [isLoggedIn]);

  const fetchScheduledBroadcasts = async () => {
    try {
      const res = await fetch('/api/scheduled-broadcasts', {
        method: 'POST',
        headers: { Authorization: 'Bearer admin53' }
      });
      const data = await res.json();
      if (res.ok) setScheduledBroadcasts(data.broadcasts);
    } catch (e) {
      console.error('Failed to fetch scheduled broadcasts', e);
    }
  };

  const handleEditSave = async () => {
    if (!editingBroadcast) return;
    setIsSavingEdit(true);
    setEditResult({ type: "", message: "" });
    try {
      const res = await fetch('/api/scheduled-broadcasts/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer admin53' },
        body: JSON.stringify({ action: 'update', id: editingBroadcast.id, subject: editSubject, message: editMessage, scheduledAt: editScheduledAt })
      });
      if (res.ok) {
        setEditResult({ type: "success", message: "Broadcast updated successfully." });
        await fetchScheduledBroadcasts();
        setTimeout(() => { setEditingBroadcast(null); setEditResult({ type: "", message: "" }); }, 1500);
      } else {
        const d = await res.json();
        setEditResult({ type: "error", message: d.error || "Update failed" });
      }
    } catch (e: any) {
      setEditResult({ type: "error", message: e.message });
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteBroadcast = async (id: string) => {
    if (!confirm('Are you sure you want to delete this scheduled broadcast?')) return;
    try {
      await fetch('/api/scheduled-broadcasts/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer admin53' },
        body: JSON.stringify({ action: 'delete', id })
      });
      await fetchScheduledBroadcasts();
    } catch (e) {
      console.error('Delete failed', e);
    }
  };

  const openEdit = (b: any) => {
    setEditingBroadcast(b);
    setEditSubject(b.subject);
    setEditMessage(b.message);
    const d = new Date(b.scheduledAt);
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    setEditScheduledAt(local);
    setEditResult({ type: "", message: "" });
  };

  const handleBroadcastSubmit = async (e: React.FormEvent, isScheduled: boolean) => {
    e.preventDefault();
    if (!broadcastSubject || !broadcastMessage) {
      setBroadcastResult({ type: "error", message: "Subject and Message are required." });
      return;
    }
    
    // Use manually selected emails
    if (selectedEmails.length === 0) {
      setBroadcastResult({ type: "error", message: "No recipients selected." });
      return;
    }

    setIsBroadcasting(true);
    setBroadcastResult({ type: "", message: "" });

    try {
      const payload = {
        emails: selectedEmails,
        subject: broadcastSubject,
        message: broadcastMessage,
        secret: 'admin53',
        scheduledAt: (isScheduled && scheduledDate) ? new Date(scheduledDate).toISOString() : null
      };

      const res = await fetch('/api/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (res.ok) {
        if (payload.scheduledAt) {
          setBroadcastResult({ type: "success", message: `Successfully scheduled email for ${new Date(payload.scheduledAt).toLocaleString()}.` });
        } else {
          let msg = `Successfully sent broadcast to ${data.count} recipients.`;
          if (data.skipped > 0) {
            msg += ` ${data.skipped} emails were skipped due to daily quota limits.`;
          }
          setBroadcastResult({ type: "success", message: msg });
          if (data.quota) setEmailQuota(data.quota);
        }
        setBroadcastSubject("");
        setBroadcastMessage("");
        setScheduledDate("");
      } else {
        setBroadcastResult({ type: "error", message: data.error || "Broadcast failed" });
      }
    } catch (err: any) {
      setBroadcastResult({ type: "error", message: err.message || "Broadcast failed" });
    } finally {
      setIsBroadcasting(false);
    }
  };

  useEffect(() => {
    const savedLogin = localStorage.getItem("proconix_admin_logged_in");
    if (savedLogin === "true") {
      setIsLoggedIn(true);
    }
  }, []);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (username === "admin" && password === "admin53") {
      setIsLoggedIn(true);
      localStorage.setItem("proconix_admin_logged_in", "true");
      setError("");
    } else {
      setError("Invalid credentials. Please try again.");
    }
  };

  const [isLoading, setIsLoading] = useState(true);
  const [firebaseError, setFirebaseError] = useState<string | null>(null);

  useEffect(() => {
    if (isLoggedIn) {
      setIsLoading(true);
      const q = query(collection(db, "formSubmissions"), orderBy("createdAt", "desc"));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        setSubmissions(data);
        setIsLoading(false);
        setFirebaseError(null);
        
        if (!hasInitializedSelection.current && data.length > 0) {
          const valid = Array.from(new Set(
            data
              .map(sub => (sub as any).email)
              .filter(email => email && email.includes('@'))
          )) as string[];
          setSelectedEmails(valid);
          hasInitializedSelection.current = true;
        }
      }, (err) => {
        console.error("Error fetching submissions:", err);
        setFirebaseError(err.message);
        setIsLoading(false);
        
        // If it's a missing index error, Firebase provides a URL in the console
        if (err.message.includes("index")) {
          setFirebaseError("Firestore Index Missing: You need to create an index for 'formSubmissions' with 'createdAt' descending. Check the browser console for the direct link.");
        }
      });
      fetchScheduledBroadcasts();
      return () => unsubscribe();
    }
  }, [isLoggedIn]);

  // Filter to display actual registered user signups with a valid email (e.g. Checklist downloads)
  const standardSubmissions = submissions.filter(sub => {
    return sub.email && sub.email.includes('@') && sub.name !== 'Anonymous Click' && !sub.name?.includes('Anonymous');
  });

  if (!isLoggedIn) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", justifyContent: "center", alignItems: "center", backgroundColor: "#0B1D35", color: "#F7F8FA" }}>
        <div style={{ background: "rgba(255,255,255,0.05)", padding: "40px", borderRadius: "12px", border: "1px solid rgba(201,168,76,0.3)", maxWidth: "400px", width: "100%" }}>
          <h2 style={{ textAlign: "center", marginBottom: "20px", color: "#C9A84C" }}>PROCONIX ADMIN</h2>
          {error && <p style={{ color: "#ff6b6b", textAlign: "center", marginBottom: "15px", fontSize: "0.9rem" }}>{error}</p>}
          <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
            <input 
              type="text" 
              placeholder="Username" 
              value={username} 
              onChange={(e) => setUsername(e.target.value)}
              style={{ padding: "12px", borderRadius: "4px", border: "1px solid rgba(255,255,255,0.1)", background: "rgba(0,0,0,0.2)", color: "#fff" }}
              required 
            />
            <input 
              type="password" 
              placeholder="Password" 
              value={password} 
              onChange={(e) => setPassword(e.target.value)}
              style={{ padding: "12px", borderRadius: "4px", border: "1px solid rgba(255,255,255,0.1)", background: "rgba(0,0,0,0.2)", color: "#fff" }}
              required 
            />
            <button type="submit" style={{ padding: "12px", background: "#C9A84C", color: "#0B1D35", border: "none", borderRadius: "4px", fontWeight: "bold", cursor: "pointer", marginTop: "10px" }}>LOGIN</button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <>
      <style dangerouslySetInnerHTML={{__html: `
        .admin-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; }
        .admin-header-actions { display: flex; gap: 15px; }
        .admin-title { font-size: 32px; }
        @media (max-width: 768px) {
          .admin-header { flex-direction: column; align-items: flex-start; gap: 15px; }
          .admin-header-actions { width: 100%; justify-content: space-between; }
          .admin-title { font-size: 24px; }
          .hide-on-mobile { display: none !important; }
        }
      `}} />
      <div style={{ minHeight: "100vh", backgroundColor: "#07142A", padding: "40px 20px", color: "#FFFFFF", fontFamily: "'DM Sans', sans-serif" }}>
        <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
        <div className="admin-header">
          <h1 className="admin-title" style={{ color: "#FFFFFF", margin: 0, fontFamily: "'Cormorant Garamond', serif" }}>PROCONIX <span style={{ color: "#C9A84C" }}>DASHBOARD</span></h1>
          <div className="admin-header-actions" style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
            <a href="/admin/leads" style={{ padding: "8px 16px", background: "rgba(201,168,76,0.15)", border: "1px solid rgba(201,168,76,0.4)", color: "#C9A84C", borderRadius: "4px", textDecoration: "none", fontWeight: "bold", fontSize: "0.85rem", fontFamily: "'DM Sans', sans-serif" }}>
              📧 Lead Management
            </a>
            <a href="/lead" target="_blank" rel="noopener noreferrer" style={{ padding: "8px 16px", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.15)", color: "#FFFFFF", borderRadius: "4px", textDecoration: "none", fontWeight: "bold", fontSize: "0.85rem", fontFamily: "'DM Sans', sans-serif" }}>
              👁️ View Lead Page
            </a>
            <button onClick={() => {
              const newState = !showBroadcast;
              setShowBroadcast(newState);
              if (newState) fetchQuota();
            }} style={{ padding: "8px 16px", background: "#C9A84C", color: "#0B1D35", border: "none", borderRadius: "4px", cursor: "pointer", fontWeight: "bold", display: "flex", alignItems: "center", gap: "8px", fontFamily: "'DM Sans', sans-serif" }}>
              <span>{showBroadcast ? "Close Broadcast" : "Broadcast Email"}</span>
              <span style={{ background: "rgba(0,0,0,0.2)", padding: "2px 6px", borderRadius: "12px", fontSize: "0.8rem", color: "#0B1D35" }}>
                {selectedEmails.length}
              </span>
            </button>
            <button onClick={() => {
              setIsLoggedIn(false);
              localStorage.removeItem("proconix_admin_logged_in");
            }} style={{ padding: "8px 16px", background: "rgba(255,255,255,0.1)", color: "#fff", border: "1px solid rgba(255,255,255,0.2)", borderRadius: "4px", cursor: "pointer", fontFamily: "'DM Sans', sans-serif" }}>Logout</button>
          </div>
        </div>

        {showBroadcast && (
          <div style={{ background: "#122647", borderRadius: "8px", boxShadow: "0 8px 24px rgba(0,0,0,0.2)", overflow: "hidden", marginBottom: "30px", border: "1px solid rgba(201,168,76,0.3)" }}>
            <div style={{ padding: "20px", borderBottom: "1px solid rgba(201,168,76,0.1)", background: "#0B1D35" }}>
              <h3 style={{ margin: 0, color: "#FFFFFF", fontFamily: "'Cormorant Garamond', serif", fontSize: "24px" }}>Broadcast Email to Selected Leads ({selectedEmails.length})</h3>
            </div>
            <div style={{ padding: "20px" }}>
              <p style={{ color: "#C2D4E4", marginBottom: "20px", fontSize: "0.95rem" }}>
                This will send an email from <strong style={{ color: "#C9A84C" }}>info@proconixpmc.com</strong> to the <strong style={{ color: "#C9A84C" }}>{selectedEmails.length}</strong> selected recipients. Recipients are BCC'd for privacy.
              </p>
              
              <form style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
                <div>
                  <label style={{ display: "block", marginBottom: "8px", color: "#C9A84C", fontWeight: "bold", fontSize: "0.9rem", textTransform: "uppercase", letterSpacing: "1px" }}>Subject</label>
                  <input 
                    type="text" 
                    placeholder="Enter email subject..." 
                    value={broadcastSubject}
                    onChange={(e) => setBroadcastSubject(e.target.value)}
                    style={{ width: "100%", padding: "14px", border: "1px solid rgba(201,168,76,0.2)", borderRadius: "4px", background: "rgba(11,29,53,0.6)", color: "#FFFFFF", fontFamily: "'DM Sans', sans-serif", fontSize: "15px" }}
                    required 
                  />
                </div>
                <div>
                  <label style={{ display: "block", marginBottom: "8px", color: "#C9A84C", fontWeight: "bold", fontSize: "0.9rem", textTransform: "uppercase", letterSpacing: "1px" }}>Message Body</label>
                  <textarea 
                    placeholder="Write your message here... HTML tags will be escaped, but line breaks are preserved." 
                    value={broadcastMessage}
                    onChange={(e) => setBroadcastMessage(e.target.value)}
                    style={{ width: "100%", padding: "14px", border: "1px solid rgba(201,168,76,0.2)", borderRadius: "4px", minHeight: "180px", background: "rgba(11,29,53,0.6)", color: "#FFFFFF", fontFamily: "'DM Sans', sans-serif", fontSize: "15px", resize: "vertical" }}
                    required 
                  />
                </div>

                <div>
                  <label style={{ display: "block", marginBottom: "8px", color: "#C9A84C", fontWeight: "bold", fontSize: "0.9rem", textTransform: "uppercase", letterSpacing: "1px" }}>Schedule (Optional)</label>
                  <input 
                    type="datetime-local" 
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    style={{ width: "100%", padding: "14px", border: "1px solid rgba(201,168,76,0.2)", borderRadius: "4px", background: "rgba(11,29,53,0.6)", color: "#FFFFFF", fontFamily: "'DM Sans', sans-serif", fontSize: "15px" }}
                  />
                  <p style={{ margin: "5px 0 0", color: "#8EA8C3", fontSize: "0.8rem" }}>Only required if you are clicking 'Schedule Email'.</p>
                </div>

                {emailQuota && (
                  <div style={{ padding: "12px", background: "rgba(11,29,53,0.4)", borderRadius: "6px", border: "1px solid rgba(201,168,76,0.15)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px", fontSize: "0.85rem" }}>
                      <span style={{ color: "#C2D4E4" }}>Daily Sending Limit</span>
                      <span style={{ color: "#C9A84C", fontWeight: "bold" }}>{emailQuota.used} / {emailQuota.limit} Used</span>
                    </div>
                    <div style={{ height: "6px", background: "rgba(255,255,255,0.1)", borderRadius: "3px", overflow: "hidden" }}>
                      <div style={{ 
                        height: "100%", 
                        width: `${(emailQuota.used / emailQuota.limit) * 100}%`, 
                        background: emailQuota.used >= emailQuota.limit ? "#e57373" : "#C9A84C",
                        transition: "width 0.5s ease" 
                      }}></div>
                    </div>
                    <p style={{ margin: "8px 0 0", color: "#8EA8C3", fontSize: "0.75rem", textAlign: "right" }}>
                      {emailQuota.remaining} emails remaining in next 24h
                    </p>
                  </div>
                )}
                
                {broadcastResult.message && (
                  <div style={{ padding: "15px", borderRadius: "4px", backgroundColor: broadcastResult.type === 'success' ? 'rgba(46, 125, 50, 0.2)' : 'rgba(198, 40, 40, 0.2)', color: broadcastResult.type === 'success' ? '#81c784' : '#e57373', border: `1px solid ${broadcastResult.type === 'success' ? '#2e7d32' : '#c62828'}` }}>
                    {broadcastResult.message}
                  </div>
                )}
                
                <div style={{ display: "flex", gap: "15px", flexWrap: "wrap" }}>
                  <button 
                    type="button" 
                    onClick={(e) => handleBroadcastSubmit(e, false)}
                    disabled={isBroadcasting || submissions.length === 0}
                    style={{ 
                      padding: "14px 28px", 
                      background: "#C9A84C", 
                      color: "#0B1D35", 
                      border: "none", 
                      borderRadius: "4px", 
                      fontWeight: "bold", 
                      cursor: (isBroadcasting || submissions.length === 0) ? "not-allowed" : "pointer", 
                      opacity: (isBroadcasting || submissions.length === 0) ? 0.6 : 1,
                      fontFamily: "'DM Sans', sans-serif",
                      textTransform: "uppercase",
                      letterSpacing: "1px"
                    }}
                  >
                    {isBroadcasting && !scheduledDate ? "Sending..." : "Send Broadcast Now"}
                  </button>

                  <button 
                    type="button" 
                    onClick={(e) => handleBroadcastSubmit(e, true)}
                    disabled={isBroadcasting || submissions.length === 0 || !scheduledDate}
                    style={{ 
                      padding: "14px 28px", 
                      background: "rgba(201,168,76,0.1)", 
                      color: "#C9A84C", 
                      border: "1px solid #C9A84C", 
                      borderRadius: "4px", 
                      fontWeight: "bold", 
                      cursor: (isBroadcasting || submissions.length === 0 || !scheduledDate) ? "not-allowed" : "pointer", 
                      opacity: (isBroadcasting || submissions.length === 0 || !scheduledDate) ? 0.6 : 1,
                      fontFamily: "'DM Sans', sans-serif",
                      textTransform: "uppercase",
                      letterSpacing: "1px"
                    }}
                  >
                    {isBroadcasting && scheduledDate ? "Scheduling..." : "Schedule Email"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "20px", marginBottom: "30px" }}>
          <div style={{ background: "#122647", padding: "20px", borderRadius: "8px", boxShadow: "0 8px 24px rgba(0,0,0,0.15)", borderLeft: "4px solid #C9A84C", borderTop: "1px solid rgba(255,255,255,0.05)", borderRight: "1px solid rgba(255,255,255,0.05)", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
            <h4 style={{ margin: "0 0 10px 0", color: "#8EA8C3", fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "1px" }}>Total Unique Emails</h4>
            <div style={{ fontSize: "2.2rem", fontWeight: "bold", color: "#FFFFFF", fontFamily: "'Cormorant Garamond', serif" }}>
              {Array.from(new Set(standardSubmissions.map(s => s.email).filter(e => e && e.includes('@')))).length}
            </div>
          </div>
          <div style={{ background: "#122647", padding: "20px", borderRadius: "8px", boxShadow: "0 8px 24px rgba(0,0,0,0.15)", borderLeft: "4px solid #C9A84C", borderTop: "1px solid rgba(255,255,255,0.05)", borderRight: "1px solid rgba(255,255,255,0.05)", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
            <h4 style={{ margin: "0 0 10px 0", color: "#8EA8C3", fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "1px" }}>briefing calls</h4>
            <div style={{ fontSize: "2.2rem", fontWeight: "bold", color: "#FFFFFF", fontFamily: "'Cormorant Garamond', serif" }}>
              {submissions.filter(s => s.type && (s.type.includes('Call') || s.type.includes('Lead Capture'))).length}
            </div>
          </div>
          <div style={{ background: "#122647", padding: "20px", borderRadius: "8px", boxShadow: "0 8px 24px rgba(0,0,0,0.15)", borderLeft: "4px solid #C9A84C", borderTop: "1px solid rgba(255,255,255,0.05)", borderRight: "1px solid rgba(255,255,255,0.05)", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
            <h4 style={{ margin: "0 0 10px 0", color: "#8EA8C3", fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "1px" }}>Total Interactions</h4>
            <div style={{ fontSize: "2.2rem", fontWeight: "bold", color: "#FFFFFF", fontFamily: "'Cormorant Garamond', serif" }}>
              {submissions.length}
            </div>
          </div>
        </div>

        {/* Automated Prospect Outreach (10/Day) Panel */}
        <div style={{ background: "#122647", borderRadius: "8px", boxShadow: "0 8px 24px rgba(0,0,0,0.15)", overflow: "hidden", border: "1px solid rgba(201,168,76,0.25)", marginBottom: "30px" }}>
          <div style={{ padding: "20px", borderBottom: "1px solid rgba(201,168,76,0.15)", background: "#0B1D35", display: "flex", flexWrap: "wrap", gap: "12px", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <h3 style={{ margin: 0, color: "#FFFFFF", fontFamily: "'Cormorant Garamond', serif", fontSize: "24px" }}>
                Automated Daily Prospect Outreach (10/Day)
              </h3>
              <p style={{ margin: "4px 0 0", color: "#8EA8C3", fontSize: "13px" }}>
                Sends branded Executive Briefing invitations via <strong>info@proconixpmc.com</strong> to verified African Real Estate, Hospitality &amp; Industrial sponsors.
              </p>
            </div>
            <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
              <button
                onClick={handleToggleOutreach}
                style={{
                  padding: "10px 18px",
                  borderRadius: "6px",
                  border: outreachStatus?.enabled ? "1px solid #22c55e" : "1px solid #ef4444",
                  background: outreachStatus?.enabled ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)",
                  color: outreachStatus?.enabled ? "#4ade80" : "#f87171",
                  fontWeight: 700,
                  cursor: "pointer",
                  fontSize: "13px"
                }}
              >
                {outreachStatus?.enabled ? "● Module ENABLED (Click to Disable)" : "○ Module DISABLED (Click to Enable)"}
              </button>
              <button
                onClick={handleRunOutreachNow}
                disabled={isOutreachRunning || !outreachStatus?.enabled}
                style={{
                  padding: "10px 18px",
                  borderRadius: "6px",
                  border: "none",
                  background: outreachStatus?.enabled ? "#C9A84C" : "#475569",
                  color: "#07142A",
                  fontWeight: 700,
                  cursor: outreachStatus?.enabled && !isOutreachRunning ? "pointer" : "not-allowed",
                  fontSize: "13px",
                  opacity: isOutreachRunning ? 0.7 : 1
                }}
              >
                {isOutreachRunning ? "Sending Batch..." : "Send 10 Prospects Now"}
              </button>
            </div>
          </div>

          <div style={{ padding: "20px" }}>
            {outreachFeedback.message && (
              <div style={{
                padding: "10px 14px",
                borderRadius: "6px",
                marginBottom: "16px",
                background: outreachFeedback.type === 'success' ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)",
                border: outreachFeedback.type === 'success' ? "1px solid #22c55e" : "1px solid #ef4444",
                color: outreachFeedback.type === 'success' ? "#86efac" : "#fca5a5",
                fontSize: "13px"
              }}>
                {outreachFeedback.message}
              </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "16px", marginBottom: "20px" }}>
              <div style={{ background: "#0B1D35", padding: "14px", borderRadius: "6px", border: "1px solid rgba(255,255,255,0.06)" }}>
                <div style={{ fontSize: "11px", color: "#8EA8C3", textTransform: "uppercase", letterSpacing: "1px" }}>Total Sent</div>
                <div style={{ fontSize: "24px", fontWeight: 700, color: "#C9A84C", marginTop: "4px" }}>{outreachStatus?.totalSent ?? 0}</div>
              </div>
              <div style={{ background: "#0B1D35", padding: "14px", borderRadius: "6px", border: "1px solid rgba(255,255,255,0.06)" }}>
                <div style={{ fontSize: "11px", color: "#8EA8C3", textTransform: "uppercase", letterSpacing: "1px" }}>Pending Queue</div>
                <div style={{ fontSize: "24px", fontWeight: 700, color: "#FFFFFF", marginTop: "4px" }}>{outreachStatus?.pendingCount ?? 0}</div>
              </div>
              <div style={{ background: "#0B1D35", padding: "14px", borderRadius: "6px", border: "1px solid rgba(255,255,255,0.06)" }}>
                <div style={{ fontSize: "11px", color: "#8EA8C3", textTransform: "uppercase", letterSpacing: "1px" }}>Last Automated Run</div>
                <div style={{ fontSize: "13px", fontWeight: 600, color: "#D0DFEE", marginTop: "8px" }}>
                  {outreachStatus?.lastRunAt ? new Date(outreachStatus.lastRunAt).toLocaleString() : "Not run yet"}
                </div>
              </div>
            </div>

            {outreachStatus?.recentSent && outreachStatus.recentSent.length > 0 && (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13px" }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid rgba(201,168,76,0.2)", color: "#8EA8C3" }}>
                      <th style={{ padding: "8px 10px" }}>Company</th>
                      <th style={{ padding: "8px 10px" }}>Email</th>
                      <th style={{ padding: "8px 10px" }}>Sector</th>
                      <th style={{ padding: "8px 10px" }}>Region</th>
                      <th style={{ padding: "8px 10px" }}>Sent At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {outreachStatus.recentSent.map((item: any, idx: number) => (
                      <tr key={item.id || idx} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)", color: "#E2ECF7" }}>
                        <td style={{ padding: "8px 10px", fontWeight: 600 }}>{item.company}</td>
                        <td style={{ padding: "8px 10px", color: "#C9A84C" }}>{item.email}</td>
                        <td style={{ padding: "8px 10px" }}>{item.sector}</td>
                        <td style={{ padding: "8px 10px" }}>{item.region}</td>
                        <td style={{ padding: "8px 10px", color: "#8EA8C3" }}>{item.sentAt ? new Date(item.sentAt).toLocaleString() : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Registered Leads Table */}
        <div style={{ background: "#122647", borderRadius: "8px", boxShadow: "0 8px 24px rgba(0,0,0,0.15)", overflow: "hidden", border: "1px solid rgba(255,255,255,0.05)", marginBottom: "30px" }}>
          <div style={{ padding: "20px", borderBottom: "1px solid rgba(201,168,76,0.1)", background: "#0B1D35", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0, color: "#FFFFFF", fontFamily: "'Cormorant Garamond', serif", fontSize: "24px" }}>Registered Contact/Audit Leads ({standardSubmissions.length})</h3>
            <button 
              onClick={async () => {
                if (confirm("Are you sure you want to delete ALL registered leads? This cannot be undone.") && 
                    confirm("FINAL CONFIRMATION: Are you REALLY sure?")) {
                  try {
                    const q = query(collection(db, "formSubmissions"));
                    const snap = await getDocs(q);
                    const deletes = snap.docs.map(d => deleteDoc(doc(db, "formSubmissions", d.id)));
                    await Promise.all(deletes);
                    alert("All leads have been cleared.");
                  } catch (e: any) {
                    alert("Error clearing leads: " + e.message);
                  }
                }
              }}
              style={{ padding: "6px 12px", background: "rgba(229, 115, 115, 0.1)", color: "#e57373", border: "1px solid rgba(229, 115, 115, 0.3)", borderRadius: "4px", fontSize: "0.8rem", cursor: "pointer", fontWeight: "bold" }}
            >
              CLEAR ALL LEADS
            </button>
          </div>
          
          {firebaseError && (
            <div style={{ padding: "20px", backgroundColor: "rgba(198, 40, 40, 0.1)", color: "#e57373", borderBottom: "1px solid rgba(198, 40, 40, 0.2)" }}>
              <strong>Firebase Error:</strong> {firebaseError}
              <br/>
              <span style={{ fontSize: "0.85rem" }}>
                Ensure your <a href="https://console.firebase.google.com/u/0/project/proconix-pmc/firestore/rules" target="_blank" rel="noopener noreferrer" style={{ color: "#ef9a9a", textDecoration: "underline" }}>Firestore Rules</a> allow read/write and that indices are created.
              </span>
            </div>
          )}

          {isLoading ? (
            <div style={{ padding: "40px", textAlign: "center", color: "#8EA8C3" }}>Loading submissions...</div>
          ) : submissions.length === 0 ? (
            <div style={{ padding: "40px", textAlign: "center", color: "#8EA8C3" }}>
              No submissions found yet in <strong>formSubmissions</strong> collection.
              <br/>
              <br/>
              <a href="https://console.firebase.google.com/u/0/project/proconix-pmc/firestore/databases/-default-/data" target="_blank" rel="noopener noreferrer" style={{ color: "#C9A84C", textDecoration: "underline" }}>Check Firestore Console</a>
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                <thead>
                  <tr style={{ background: "rgba(11,29,53,0.5)", color: "#C9A84C", textTransform: "uppercase", letterSpacing: "1px" }}>
                    <th style={{ padding: "15px", width: "40px" }}>
                      <input 
                        type="checkbox" 
                        checked={selectedEmails.length > 0 && selectedEmails.length === Array.from(new Set(standardSubmissions.map(s => s.email))).length}
                        onChange={(e) => {
                          const allValid = Array.from(new Set(standardSubmissions.map(s => s.email))) as string[];
                          setSelectedEmails(e.target.checked ? allValid : []);
                        }}
                        style={{ cursor: "pointer", accentColor: "#C9A84C" }}
                      />
                    </th>
                    <th style={{ padding: "15px", fontSize: "0.85rem" }}>Date & Time</th>
                    <th className="hide-on-mobile" style={{ padding: "15px", fontSize: "0.85rem" }}>Type</th>
                    <th style={{ padding: "15px", fontSize: "0.85rem" }}>First Name</th>
                    <th style={{ padding: "15px", fontSize: "0.85rem" }}>Email</th>
                    <th className="hide-on-mobile" style={{ padding: "15px", fontSize: "0.85rem" }}>Country</th>
                    <th className="hide-on-mobile" style={{ padding: "15px", fontSize: "0.85rem" }}>Sector & Budget</th>
                    <th className="hide-on-mobile" style={{ padding: "15px", fontSize: "0.85rem" }}>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {standardSubmissions.map((sub) => (
                    <tr key={sub.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)", transition: "background 0.2s", background: selectedEmails.includes(sub.email) ? "rgba(201,168,76,0.05)" : "transparent" }} onMouseOver={(e) => e.currentTarget.style.background = selectedEmails.includes(sub.email) ? 'rgba(201,168,76,0.08)' : 'rgba(255,255,255,0.02)'} onMouseOut={(e) => e.currentTarget.style.background = selectedEmails.includes(sub.email) ? 'rgba(201,168,76,0.05)' : 'transparent'}>
                      <td style={{ padding: "15px" }}>
                        <input 
                          type="checkbox" 
                          checked={selectedEmails.includes(sub.email)}
                          onChange={() => {
                            if (selectedEmails.includes(sub.email)) {
                              setSelectedEmails(selectedEmails.filter(e => e !== sub.email));
                            } else {
                              setSelectedEmails([...selectedEmails, sub.email]);
                            }
                          }}
                          style={{ cursor: "pointer", accentColor: "#C9A84C" }}
                        />
                      </td>
                      <td style={{ padding: "15px", color: "#8EA8C3", fontSize: "0.9rem" }}>
                        {sub.createdAt ? new Date(sub.createdAt.toDate()).toLocaleString([], { year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Just now'}
                      </td>
                      <td className="hide-on-mobile" style={{ padding: "15px" }}>
                        <span style={{ 
                          background: sub.type === 'briefing call Click' ? 'rgba(230, 81, 0, 0.1)' : 'rgba(46, 125, 50, 0.1)', 
                          color: sub.type === 'briefing call Click' ? '#ffb74d' : '#81c784', 
                          border: `1px solid ${sub.type === 'briefing call Click' ? 'rgba(230, 81, 0, 0.3)' : 'rgba(46, 125, 50, 0.3)'}`,
                          padding: "4px 10px", 
                          borderRadius: "12px", 
                          fontSize: "0.75rem", 
                          fontWeight: "bold",
                          letterSpacing: "0.5px"
                        }}>
                          {sub.type}
                        </span>
                      </td>
                      <td style={{ padding: "15px", color: "#FFFFFF", fontWeight: "500" }}>{sub.name || ''}</td>
                      <td style={{ padding: "15px", color: "#C2D4E4" }}><a href={`mailto:${sub.email}`} style={{ color: "#C9A84C", textDecoration: "none" }}>{sub.email}</a></td>
                      <td className="hide-on-mobile" style={{ padding: "15px", color: "#C2D4E4" }}>{sub.country}</td>
                      <td className="hide-on-mobile" style={{ padding: "15px", color: "#C2D4E4" }}>
                        {sub.sector !== 'Not provided' ? sub.sector : ''}
                        {sub.budget !== 'Not provided' ? <span style={{ color: "#8EA8C3" }}> ({sub.budget})</span> : ''}
                      </td>
                      <td className="hide-on-mobile" style={{ padding: "15px", color: "#8EA8C3", maxWidth: "200px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontStyle: "italic" }} title={sub.details}>
                        {sub.details !== 'Not provided' ? sub.details : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Anonymous/Click Interactions Toggle */}
        <div style={{ textAlign: "center", marginBottom: "30px" }}>
          <button 
            onClick={() => setShowAnonymous(!showAnonymous)}
            style={{ 
              padding: "10px 20px", 
              background: "rgba(11,29,53,0.8)", 
              color: "#C2D4E4", 
              border: "1px solid rgba(201,168,76,0.3)", 
              borderRadius: "50px", 
              cursor: "pointer", 
              fontFamily: "'DM Sans', sans-serif",
              fontSize: "0.85rem",
              transition: "all 0.2s ease"
            }}
            onMouseOver={(e) => { e.currentTarget.style.color = "#C9A84C"; e.currentTarget.style.borderColor = "#C9A84C"; }}
            onMouseOut={(e) => { e.currentTarget.style.color = "#C2D4E4"; e.currentTarget.style.borderColor = "rgba(201,168,76,0.3)"; }}
          >
            {showAnonymous ? "Hide Anonymous & Click Interactions" : `Show Anonymous & Click Interactions (${submissions.filter(sub => !sub.email || !sub.email.includes('@') || sub.name === 'Anonymous Click' || sub.name?.includes('Anonymous')).length})`}
          </button>
        </div>

        {/* Anonymous Interactions Table */}
        {showAnonymous && (
          <div style={{ background: "#122647", borderRadius: "8px", boxShadow: "0 8px 24px rgba(0,0,0,0.15)", overflow: "hidden", border: "1px solid rgba(255,255,255,0.05)", marginBottom: "30px" }}>
            <div style={{ padding: "20px 24px", borderBottom: "1px solid rgba(201,168,76,0.1)", background: "#0B1D35" }}>
              <h3 style={{ margin: 0, color: "#FFFFFF", fontFamily: "'Cormorant Garamond', serif", fontSize: "20px" }}>Anonymous & Click Interactions</h3>
            </div>
            
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                <thead>
                  <tr style={{ background: "rgba(11,29,53,0.3)", color: "#C9A84C", textTransform: "uppercase", letterSpacing: "1px" }}>
                    <th style={{ padding: "14px 16px", fontSize: "0.8rem" }}>Date & Time</th>
                    <th style={{ padding: "14px 16px", fontSize: "0.8rem" }}>Type/Interaction</th>
                    <th style={{ padding: "14px 16px", fontSize: "0.8rem" }}>First Name/Source</th>
                    <th style={{ padding: "14px 16px", fontSize: "0.8rem" }}>Email/Status</th>
                    <th className="hide-on-mobile" style={{ padding: "14px 16px", fontSize: "0.8rem" }}>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {submissions.filter(sub => !sub.email || !sub.email.includes('@') || sub.name === 'Anonymous Click' || sub.name?.includes('Anonymous')).map((sub) => (
                    <tr key={sub.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.03)", fontSize: "0.85rem" }}>
                      <td style={{ padding: "13px 16px", color: "#8EA8C3", whiteSpace: "nowrap" }}>
                        {sub.createdAt ? new Date(sub.createdAt.toDate()).toLocaleString([], { year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Just now'}
                      </td>
                      <td style={{ padding: "13px 16px" }}>
                        <span style={{ 
                          background: sub.type === 'WhatsApp Click' ? 'rgba(37, 211, 102, 0.1)' : 'rgba(255, 255, 255, 0.05)', 
                          color: sub.type === 'WhatsApp Click' ? '#25D366' : '#C2D4E4', 
                          border: `1px solid ${sub.type === 'WhatsApp Click' ? 'rgba(37, 211, 102, 0.3)' : 'rgba(255, 255, 255, 0.1)'}`,
                          padding: "4px 10px", 
                          borderRadius: "12px", 
                          fontSize: "0.72rem",
                          fontWeight: "bold"
                        }}>
                          {sub.type || 'Anonymous Click'}
                        </span>
                      </td>
                      <td style={{ padding: "13px 16px", color: "#FFFFFF", fontWeight: "600" }}>
                        {sub.name || 'Anonymous'}
                      </td>
                      <td style={{ padding: "13px 16px", color: "#8EA8C3" }}>
                        {sub.email || 'N/A'}
                      </td>
                      <td className="hide-on-mobile" style={{ padding: "13px 16px", color: "#C2D4E4", fontStyle: "italic" }}>
                        {sub.details || 'Unregistered intent'}
                      </td>
                    </tr>
                  ))}
                  {submissions.filter(sub => !sub.email || !sub.email.includes('@') || sub.name === 'Anonymous Click' || sub.name?.includes('Anonymous')).length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ padding: "20px", textAlign: "center", color: "#8EA8C3" }}>No anonymous/click interactions found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Scheduled Email History */}
        <div style={{ marginTop: "30px" }}>
          <div style={{ textAlign: "center", marginBottom: "20px" }}>
            <button
              onClick={() => { setShowScheduledHistory(!showScheduledHistory); if (!showScheduledHistory) fetchScheduledBroadcasts(); }}
              style={{ padding: "10px 20px", background: "rgba(11,29,53,0.8)", color: "#C9A84C", border: "1px solid rgba(201,168,76,0.5)", borderRadius: "50px", cursor: "pointer", fontFamily: "'DM Sans', sans-serif", fontSize: "0.9rem", transition: "all 0.2s ease" }}
            >
              {showScheduledHistory ? "Hide Scheduled Email History" : `Scheduled Email History (${scheduledBroadcasts.length})`}
            </button>
          </div>

          {showScheduledHistory && (
            <div style={{ background: "#122647", borderRadius: "8px", boxShadow: "0 8px 24px rgba(0,0,0,0.15)", overflow: "hidden", border: "1px solid rgba(201,168,76,0.2)" }}>
              <div style={{ padding: "20px", borderBottom: "1px solid rgba(201,168,76,0.1)", background: "#0B1D35", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3 style={{ margin: 0, color: "#FFFFFF", fontFamily: "'Cormorant Garamond', serif", fontSize: "22px" }}>Scheduled Email History</h3>
                <button onClick={fetchScheduledBroadcasts} style={{ padding: "6px 14px", background: "rgba(201,168,76,0.1)", color: "#C9A84C", border: "1px solid rgba(201,168,76,0.3)", borderRadius: "4px", cursor: "pointer", fontSize: "0.8rem", fontFamily: "'DM Sans', sans-serif" }}>↻ Refresh</button>
              </div>
              {scheduledBroadcasts.length === 0 ? (
                <div style={{ padding: "40px", textAlign: "center", color: "#8EA8C3" }}>No scheduled broadcasts found.</div>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                    <thead>
                      <tr style={{ background: "rgba(11,29,53,0.5)", color: "#C9A84C", textTransform: "uppercase", letterSpacing: "1px" }}>
                        <th style={{ padding: "14px 16px", fontSize: "0.8rem" }}>Subject</th>
                        <th className="hide-on-mobile" style={{ padding: "14px 16px", fontSize: "0.8rem" }}>Scheduled For</th>
                        <th className="hide-on-mobile" style={{ padding: "14px 16px", fontSize: "0.8rem" }}>Recipients</th>
                        <th style={{ padding: "14px 16px", fontSize: "0.8rem" }}>Status</th>
                        <th style={{ padding: "14px 16px", fontSize: "0.8rem" }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scheduledBroadcasts.map((b) => {
                        const statusColor = b.status === 'sent' ? '#81c784' : b.status === 'failed' ? '#e57373' : '#C9A84C';
                        const statusBg = b.status === 'sent' ? 'rgba(46,125,50,0.1)' : b.status === 'failed' ? 'rgba(198,40,40,0.1)' : 'rgba(201,168,76,0.1)';
                        const statusBorder = b.status === 'sent' ? 'rgba(46,125,50,0.3)' : b.status === 'failed' ? 'rgba(198,40,40,0.3)' : 'rgba(201,168,76,0.3)';
                        return (
                          <tr key={b.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                            <td style={{ padding: "14px 16px", color: "#FFFFFF", fontWeight: 500, maxWidth: "200px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{b.subject}</td>
                            <td className="hide-on-mobile" style={{ padding: "14px 16px", color: "#8EA8C3", fontSize: "0.9rem" }}>{b.scheduledAt ? new Date(b.scheduledAt).toLocaleString([], { year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'}</td>
                            <td className="hide-on-mobile" style={{ padding: "14px 16px", color: "#C2D4E4" }}>{b.emails?.length ?? 0}</td>
                            <td style={{ padding: "14px 16px" }}>
                              <span style={{ background: statusBg, color: statusColor, border: `1px solid ${statusBorder}`, padding: "3px 10px", borderRadius: "12px", fontSize: "0.75rem", fontWeight: "bold", textTransform: "capitalize" }}>{b.status}</span>
                            </td>
                            <td style={{ padding: "14px 16px" }}>
                              <div style={{ display: "flex", gap: "8px" }}>
                                {b.status === 'pending' && (
                                  <button onClick={() => openEdit(b)} style={{ padding: "5px 12px", background: "rgba(201,168,76,0.1)", color: "#C9A84C", border: "1px solid rgba(201,168,76,0.4)", borderRadius: "4px", cursor: "pointer", fontSize: "0.8rem", fontFamily: "'DM Sans', sans-serif" }}>Edit</button>
                                )}
                                <button onClick={() => handleDeleteBroadcast(b.id)} style={{ padding: "5px 12px", background: "rgba(198,40,40,0.1)", color: "#e57373", border: "1px solid rgba(198,40,40,0.3)", borderRadius: "4px", cursor: "pointer", fontSize: "0.8rem", fontFamily: "'DM Sans', sans-serif" }}>Delete</button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Edit Modal */}
        {editingBroadcast && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
            <div style={{ background: "#122647", border: "1px solid rgba(201,168,76,0.3)", borderRadius: "8px", width: "100%", maxWidth: "600px", overflow: "hidden" }}>
              <div style={{ padding: "20px", borderBottom: "1px solid rgba(201,168,76,0.1)", background: "#0B1D35", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3 style={{ margin: 0, color: "#FFFFFF", fontFamily: "'Cormorant Garamond', serif", fontSize: "22px" }}>Edit Scheduled Email</h3>
                <button onClick={() => setEditingBroadcast(null)} style={{ background: "none", border: "none", color: "#8EA8C3", fontSize: "1.4rem", cursor: "pointer", lineHeight: 1 }}>×</button>
              </div>
              <div style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "16px" }}>
                <div>
                  <label style={{ display: "block", marginBottom: "8px", color: "#C9A84C", fontWeight: "bold", fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "1px" }}>Subject</label>
                  <input value={editSubject} onChange={e => setEditSubject(e.target.value)} style={{ width: "100%", padding: "12px", border: "1px solid rgba(201,168,76,0.2)", borderRadius: "4px", background: "rgba(11,29,53,0.6)", color: "#FFFFFF", fontFamily: "'DM Sans', sans-serif", fontSize: "14px" }} />
                </div>
                <div>
                  <label style={{ display: "block", marginBottom: "8px", color: "#C9A84C", fontWeight: "bold", fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "1px" }}>Message</label>
                  <textarea value={editMessage} onChange={e => setEditMessage(e.target.value)} rows={6} style={{ width: "100%", padding: "12px", border: "1px solid rgba(201,168,76,0.2)", borderRadius: "4px", background: "rgba(11,29,53,0.6)", color: "#FFFFFF", fontFamily: "'DM Sans', sans-serif", fontSize: "14px", resize: "vertical" }} />
                </div>
                <div>
                  <label style={{ display: "block", marginBottom: "8px", color: "#C9A84C", fontWeight: "bold", fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "1px" }}>Scheduled Date & Time</label>
                  <input type="datetime-local" value={editScheduledAt} onChange={e => setEditScheduledAt(e.target.value)} style={{ width: "100%", padding: "12px", border: "1px solid rgba(201,168,76,0.2)", borderRadius: "4px", background: "rgba(11,29,53,0.6)", color: "#FFFFFF", fontFamily: "'DM Sans', sans-serif", fontSize: "14px" }} />
                </div>
                {editResult.message && (
                  <div style={{ padding: "12px", borderRadius: "4px", backgroundColor: editResult.type === 'success' ? 'rgba(46,125,50,0.2)' : 'rgba(198,40,40,0.2)', color: editResult.type === 'success' ? '#81c784' : '#e57373', border: `1px solid ${editResult.type === 'success' ? '#2e7d32' : '#c62828'}`, fontSize: "0.9rem" }}>
                    {editResult.message}
                  </div>
                )}
                <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
                  <button onClick={() => setEditingBroadcast(null)} style={{ padding: "10px 20px", background: "rgba(255,255,255,0.05)", color: "#8EA8C3", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "4px", cursor: "pointer", fontFamily: "'DM Sans', sans-serif" }}>Cancel</button>
                  <button onClick={handleEditSave} disabled={isSavingEdit} style={{ padding: "10px 24px", background: "#C9A84C", color: "#0B1D35", border: "none", borderRadius: "4px", fontWeight: "bold", cursor: isSavingEdit ? "not-allowed" : "pointer", opacity: isSavingEdit ? 0.7 : 1, fontFamily: "'DM Sans', sans-serif" }}>{isSavingEdit ? "Saving..." : "Save Changes"}</button>
                </div>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
    </>
  );
}

