
import { useEffect, useState } from "react";
import API from "./api";

function TeacherDashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchAnalytics() {
      try {
        const response = await API.get("/teacher/analytics");
        setAnalytics(response.data);
      } catch (err) {
        setError(
          err.response?.data?.message || "Unable to load analytics"
        );
      } finally {
        setLoading(false);
      }
    }

    fetchAnalytics();
  }, []);

  if (loading) return <h2>Loading teacher analytics...</h2>;
  if (error) return <h2>{error}</h2>;
  if (!analytics) return <h2>No analytics available</h2>;

  const overview = analytics.overview || {};

  return (
    <div style={{ padding: "30px" }}>
      <h1>Teacher Analytics</h1>

      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
        gap: "15px"
      }}>
        {Object.entries(overview).map(([key, value]) => (
          <div key={key} style={{
            padding: "20px",
            border: "1px solid #555",
            borderRadius: "10px"
          }}>
            <h3>{key.replace(/([A-Z])/g, " $1")}</h3>
            <h2>{typeof value === "object" ? JSON.stringify(value) : String(value ?? 0)}</h2>
          </div>
        ))}
      </div>

      <h2>Assignment Analytics</h2>

      {(analytics.assignments || []).map((item, index) => (
        <div key={item._id || index} style={{
          padding: "15px",
          margin: "12px 0",
          border: "1px solid #555",
          borderRadius: "8px"
        }}>
          <h3>{item.title}</h3>
          <p>Submissions: {item.submissions ?? 0}</p>
        </div>
      ))}
    </div>
  );
}

export default TeacherDashboard;
