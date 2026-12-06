import { useEffect, useState } from "react";
import API from "./api";

function Assignments() {
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchAssignments() {
      try {
        const response = await API.get("/assignments");
        setAssignments(response.data.assignments || []);
      } catch (err) {
        setError(
          err.response?.data?.message || "Unable to load assignments"
        );
      } finally {
        setLoading(false);
      }
    }

    fetchAssignments();
  }, []);

  if (loading) return <h2>Loading assignments...</h2>;
  if (error) return <h2>{error}</h2>;

  return (
    <div style={{ padding: "30px" }}>
      <h1>My Assignments</h1>

      {assignments.length === 0 ? (
        <p>No assignments available.</p>
      ) : (
        assignments.map((assignment) => (
          <div
            key={assignment._id}
            style={{
              border: "1px solid #444",
              padding: "20px",
              margin: "15px 0",
              borderRadius: "10px"
            }}
          >
            <h2>{assignment.title}</h2>
            <p>{assignment.description}</p>
            <p>
              Due: {new Date(assignment.dueDate).toLocaleDateString()}
            </p>
          </div>
        ))
      )}
    </div>
  );
}

export default Assignments;