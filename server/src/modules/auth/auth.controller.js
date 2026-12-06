import bcrypt from "bcrypt";
import { User } from "../../models/User.js";
import { AUTH_COOKIE, cookieOptions, signToken } from "../../middleware/auth.js";
import { AppError, notFound } from "../../utils/AppError.js";

const SESSION_MS = 7 * 24 * 60 * 60 * 1000;

// Compared against when the email does not exist, so a login for an unknown
// email takes as long as one for a real account (no timing side channel).
const DUMMY_HASH = bcrypt.hashSync("timing-equaliser", 12);

export async function login(req, res) {
    const { email, password, role } = req.body;

    const user = await User.findOne({ email }).select("+password");
    const passwordMatch = await bcrypt.compare(password, user?.password || DUMMY_HASH);

    // Same message for "no such email" and "wrong password": the response
    // must not reveal whether an account exists.
    if (!user || !passwordMatch) {
        throw new AppError(401, "Invalid email or password.");
    }

    // Only reached with correct credentials, so these reveal nothing new.
    if (user.isActive === false) {
        throw new AppError(403, "This account has been disabled. Contact your administrator.");
    }

    if (user.role !== role) {
        throw new AppError(403, "Please select the correct role.");
    }

    res.cookie(AUTH_COOKIE, signToken(user), { ...cookieOptions(), maxAge: SESSION_MS });

    res.json({
        success: true,
        message: "Login successful.",
        role: user.role,
        name: user.name,
        user: user.toProfile()
    });
}

export async function me(req, res) {
    const user = await User.findById(req.user.id);
    if (!user) throw notFound("User not found.");
    res.json({ success: true, user });
}

export function logout(req, res) {
    res.clearCookie(AUTH_COOKIE, cookieOptions());
    res.json({ success: true, message: "Logged out successfully." });
}
