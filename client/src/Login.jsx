
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "./api";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("student");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  async function handleLogin(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await API.post("/login", {
        email: email.trim(),
        password,
        role
      });

      const user = response.data.user;

      if (!user) {
        throw new Error("User details not received from server.");
      }

      if (user.role !== role) {
        setError("Please select the correct account type.");
        return;
      }

      navigate(
        user.role === "teacher" ? "/teacher" : "/student",
        { replace: true }
      );

    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Login failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <style>{`
        * {
          box-sizing: border-box;
        }

        .login-page {
          min-height: calc(100vh - 55px);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 35px 20px;
          background:
            radial-gradient(circle at 25% 35%, #073b2c 0%, transparent 40%),
            radial-gradient(circle at 85% 80%, #09251e 0%, transparent 35%),
            #070d13;
          color: #effff7;
          font-family: Arial, sans-serif;
        }

        .login-card {
          width: 100%;
          max-width: 1270px;
          min-height: 765px;
          display: grid;
          grid-template-columns: 1fr 1fr;
          overflow: hidden;
          border: 1px solid #174b39;
          border-radius: 28px;
          background: #0a151e;
          box-shadow: 0 20px 60px rgba(0,0,0,.35);
        }

        .login-left {
          padding: 65px 64px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          background:
            radial-gradient(circle at 75% 30%, #124b35, transparent 45%),
            linear-gradient(145deg, #102c25, #0b171b);
          border-right: 1px solid #174b39;
        }

        .brand {
          font-size: 30px;
          font-weight: 800;
        }

        .brand span {
          color: #00e68a;
        }

        .login-icon {
          width: 130px;
          height: 130px;
          display: grid;
          place-items: center;
          border: 1px solid #17613f;
          border-radius: 30px;
          background: #10382b;
          color: #00e68a;
          margin-bottom: 38px;
        }

        .login-icon svg {
          width: 65px;
          height: 65px;
        }

        .eyebrow {
          color: #a9c4b8;
          font-size: 16px;
          font-weight: 800;
          letter-spacing: 1.5px;
          margin-bottom: 20px;
        }

        .login-left h1 {
          font-size: 46px;
          line-height: 1.2;
          margin: 0 0 22px;
          letter-spacing: -1.5px;
        }

        .login-left p {
          color: #a9c4b8;
          font-size: 16px;
          line-height: 1.9;
          max-width: 450px;
        }

        .login-footer {
          color: #79988b;
          font-size: 14px;
        }

        .login-right {
          padding: 65px 54px;
          display: flex;
          flex-direction: column;
          justify-content: center;
        }

        .welcome {
          color: #00e68a;
          font-size: 14px;
          font-weight: 800;
          letter-spacing: 1.5px;
        }

        .login-right h2 {
          font-size: 32px;
          margin: 16px 0 10px;
          letter-spacing: -1px;
        }

        .subtitle {
          color: #91a69b;
          font-size: 15px;
          margin: 0 0 35px;
        }

        .field-label {
          display: block;
          color: #c4d8ce;
          font-size: 14px;
          font-weight: 700;
          margin: 22px 0 12px;
        }

        .role-options {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }

        .role-option {
          min-height: 68px;
          padding: 12px;
          border: 1px solid #263a3a;
          border-radius: 13px;
          background: #0a151e;
          color: #9cb2a6;
          cursor: pointer;
          font-size: 15px;
          font-weight: 600;
        }

        .role-option.active {
          border-color: #00e68a;
          background: #10352b;
          color: #00e68a;
        }

        .login-input {
          width: 100%;
          min-height: 56px;
          padding: 15px 17px;
          border: 1px solid #263b3a;
          border-radius: 11px;
          background: #09131c;
          color: #effff7;
          outline: none;
          font-size: 14px;
        }

        .login-input:focus {
          border-color: #00e68a;
        }

        .password-wrap {
          position: relative;
        }

        .password-wrap .login-input {
          padding-right: 52px;
        }

        .password-toggle {
          position: absolute;
          right: 15px;
          top: 50%;
          transform: translateY(-50%);
          border: none;
          background: transparent;
          color: #91a69b;
          cursor: pointer;
          font-size: 19px;
        }

        .login-button {
          width: 100%;
          min-height: 56px;
          padding: 14px;
          margin-top: 22px;
          border: none;
          border-radius: 11px;
          background: linear-gradient(90deg, #24e98a, #00c879);
          color: #04140d;
          font-size: 16px;
          font-weight: 800;
          cursor: pointer;
        }

        .login-button:disabled {
          opacity: .6;
          cursor: not-allowed;
        }

        .login-error {
          color: #ff7777;
          font-size: 13px;
          margin-top: 15px;
        }

        .secure-note {
          text-align: center;
          color: #718b80;
          font-size: 12px;
          margin-top: 75px;
        }

        @media (max-width: 900px) {
          .login-card {
            min-height: 650px;
          }

          .login-left {
            padding: 40px 30px;
          }

          .login-right {
            padding: 40px 28px;
          }

          .login-left h1 {
            font-size: 34px;
          }
        }

        @media (max-width: 650px) {
          .login-page {
            padding: 20px 12px;
          }

          .login-card {
            min-height: auto;
            grid-template-columns: 1fr;
          }

          .login-left {
            min-height: 300px;
            padding: 28px;
          }

          .login-icon {
            width: 75px;
            height: 75px;
            margin: 25px 0;
          }

          .login-icon svg {
            width: 42px;
            height: 42px;
          }

          .login-left h1 {
            font-size: 27px;
          }

          .login-left p {
            font-size: 13px;
          }

          .login-right {
            padding: 35px 25px;
          }

          .secure-note {
            margin-top: 35px;
          }
        }
      `}</style>

      <div className="login-card">

        <div className="login-left">
          <div className="brand">
            Edu<span>Track</span>
          </div>

          <div>
            <div className="login-icon">
              <svg
                viewBox="0 0 64 64"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 24L32 10L59 24L32 38L5 24Z" />
                <path d="M16 31V43C25 52 39 52 48 43V31" />
                <path d="M59 24V42" />
              </svg>
            </div>

            <div className="eyebrow">
              YOUR ACADEMIC WORKSPACE
            </div>

            <h1>
              Learn better.
              <br />
              Stay organised.
            </h1>

            <p>
              Manage assignments, track your learning activity and
              make every study session count.
            </p>
          </div>

          <div className="login-footer">
            EduTrack — Plan. Learn. Progress.
          </div>
        </div>

        <div className="login-right">
          <div className="welcome">WELCOME BACK</div>

          <h2>Sign in to EduTrack</h2>

          <p className="subtitle">
            Enter your account details to continue.
          </p>

          <form onSubmit={handleLogin} autoComplete="on">
            <label className="field-label">
              Select account type
            </label>

            <div className="role-options">
              <button
                type="button"
                className={`role-option ${role === "student" ? "active" : ""}`}
                onClick={() => setRole("student")}
              >
                ◉  Student
              </button>

              <button
                type="button"
                className={`role-option ${role === "teacher" ? "active" : ""}`}
                onClick={() => setRole("teacher")}
              >
                ◉  Teacher
              </button>
            </div>

            <label className="field-label" htmlFor="login-email">
              Email Address
            </label>

            <input
              id="login-email"
              className="login-input"
              type="email"
              name="email"
              autoComplete="username"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <label className="field-label" htmlFor="login-password">
              Password
            </label>

            <div className="password-wrap">
              <input
                id="login-password"
                className="login-input"
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "◉" : "◎"}
              </button>
            </div>

            <button
              className="login-button"
              type="submit"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>

            {error && (
              <p className="login-error">{error}</p>
            )}
          </form>

          <div className="secure-note">
            Secure account access · EduTrack Workspace
          </div>
        </div>

      </div>
    </div>
  );
}

export default Login;
