// WHAT: the login logic — find the user by email and check the password.
// WHY:  kept apart from HTTP code (controller) so it's simple to test and reuse.

import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { prisma } from "../../config/db";

import {AppError} from "../../utils/AppError";

//_____________________________________________________________________

//this function is used inside this file only. Inside login function.
export async function createRefreshToken(userId: string) {
    const token = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await prisma.refreshToken.create({
        data: { userId, tokenHash, expiresAt },
    });

    return token;
}
//_____________________________________________________________________

export async function refreshAccessToken(token: string) {
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const row = await prisma.refreshToken.findFirst({
        where: { tokenHash },
        include: { user: true },
    });

    //part 1 : throw new error
    if (!row || row.revokedAt || row.expiresAt < new Date() || !row.user.isActive) {
        throw new AppError("Invalid refresh token", 401);
    }
    

    //Generate new Access Token
    const secret = process.env.JWT_ACCESS_SECRET;
    
    if (!secret) {
    throw new Error("JWT_ACCESS_SECRET is missing in .env");
}
    const accessToken = jwt.sign(
        { sub: row.user.id, role: row.user.role },
        secret,
        { expiresIn: "15m" }
    );
    return {accessToken};
}
//_____________________________________________________________________

export async function logout(token: string){
    //it gets the token from controller.ts file.
    //this token is searched in the db so that we know which one to set true for revokedAt attribute.
    //all we need to do is first make hash of this token, 
    // search it in the refresh token table, 
    // and set revokedAt : null to revokedAt new Date() ; 
    // today it means

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    await prisma.refreshToken.updateMany({
        where:{ tokenHash , revokedAt: null},
        data: { revokedAt: new Date()},
    });
}

//_____________________________________________________________________

export async function login(email: string, password: string) {
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user || !user.isActive) {
        throw new AppError("Invalid email or password",401);
    }
    const ok = await bcrypt.compare(password, user.passwordHash)
    if (!ok) {
        throw new AppError("Invalid email or password",401);
    }

    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret) {
        throw new Error("JWT_ACCESS_SECRET is missing in .env");
    }

    // header is added by default, we dont mention what header should be added.
    const accessToken = jwt.sign(
        { sub: user.id, role: user.role },
        secret,
        { expiresIn: "15m" }
    );

    const refreshToken = await createRefreshToken(user.id);

    return {
        user: { id: user.id, name: user.name, email: user.email, role: user.role },
        accessToken,
        refreshToken,
    };
}
//_____________________________________________________________________


// ─── STEPS (what this file does, in plain words) ───
// login(email, password)
//   1. find the user by email.
//   2. no user, or deactivated? → stop with an error.
//   3. does the password match the saved hash?
//   4. password matches -> continue.
//   5. make a JWT access token (id + role, signed with the secret, valid 15 min).
//   6. return the user + the token.

