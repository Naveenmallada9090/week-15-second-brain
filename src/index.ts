import express from "express";
import { random } from "./utils.js";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { ContentModel, LinkModel, UserModel } from "./db.js";
import { JWT_PASSWORD } from "./config.js";
import { userMiddleware } from "./middleware.js";
import cors from "cors";

const app = express();
app.use(express.json());
app.use(cors());

const PORT = Number(process.env.PORT) || 3000;

const asId = (value: unknown) =>
    new mongoose.Types.ObjectId(Array.isArray(value) ? value[0] : (value as string));

app.get("/api/v1/health", (_req, res) => {
    res.json({ status: "ok" });
});

app.post("/api/v1/signup", async (req, res) => {
    const username = typeof req.body.username === "string" ? req.body.username.trim() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (username.length < 3) {
        res.status(400).json({ message: "Username must be at least 3 characters" });
        return;
    }
    if (password.length < 6) {
        res.status(400).json({ message: "Password must be at least 6 characters" });
        return;
    }

    try {
        await UserModel.create({
            username,
            password: await bcrypt.hash(password, 10)
        });

        res.json({
            message: "User signed up"
        });
    } catch (e) {
        res.status(409).json({
            message: "User already exists"
        });
    }
});

app.post("/api/v1/signin", async (req, res) => {
    const username = typeof req.body.username === "string" ? req.body.username.trim() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";

    const existingUser = await UserModel.findOne({ username });
    if (!existingUser) {
        res.status(403).json({ message: "Incorrect credentials" });
        return;
    }

    // Passwords created before hashing was added are stored in plain text,
    // so accept them once and transparently upgrade the stored value.
    const stored = existingUser.password || "";
    const isHashed = stored.startsWith("$2");
    const passwordMatches = isHashed
        ? await bcrypt.compare(password, stored)
        : stored === password;

    if (!passwordMatches) {
        res.status(403).json({ message: "Incorrect credentials" });
        return;
    }

    if (!isHashed) {
        existingUser.password = await bcrypt.hash(password, 10);
        await existingUser.save();
    }

    const token = jwt.sign({ id: existingUser._id }, JWT_PASSWORD, { expiresIn: "7d" });

    res.json({
        token,
        username: existingUser.username
    });
});

app.post("/api/v1/content", userMiddleware, async (req, res) => {
    const link = req.body.link;
    const type = req.body.type;
    await ContentModel.create({
        link,
        type,
        title: req.body.title,
        pinned: Boolean(req.body.pinned),
        userId: asId(req.userId),
        tags: [] as any[]
    });

    res.json({
        message: "Content added"
    });
});

app.get("/api/v1/content", userMiddleware, async (req, res) => {
    const content = await ContentModel.find({
        userId: asId(req.userId)
    }).populate("userId", "username");
    res.json({
        content
    });
});

app.patch("/api/v1/content/:id", userMiddleware, async (req, res) => {
    const { id: rawId } = req.params;
    const id = Array.isArray(rawId) ? rawId[0] : rawId;

    if (!mongoose.Types.ObjectId.isValid(id)) {
        res.status(400).json({ message: "Invalid content id" });
        return;
    }

    // Only allow known, user-editable fields through.
    const updates: Record<string, unknown> = {};
    if (typeof req.body.title === "string") updates.title = req.body.title;
    if (typeof req.body.link === "string") updates.link = req.body.link;
    if (typeof req.body.type === "string") updates.type = req.body.type;
    if (typeof req.body.pinned === "boolean") updates.pinned = req.body.pinned;

    if (Object.keys(updates).length === 0) {
        res.status(400).json({ message: "Nothing to update" });
        return;
    }

    const content = await ContentModel.findOneAndUpdate(
        {
            _id: id,
            userId: asId(req.userId)
        },
        { $set: updates },
        { new: true }
    );

    if (!content) {
        res.status(404).json({
            message: "Content not found or you don't have permission to edit it"
        });
        return;
    }

    res.json({ content });
});

app.delete("/api/v1/content", userMiddleware, async (req, res) => {
    const contentId = req.body.contentId;

    if (!contentId || !mongoose.Types.ObjectId.isValid(contentId)) {
        res.status(400).json({ message: "Invalid content id" });
        return;
    }

    const content = await ContentModel.findOne({
        _id: new mongoose.Types.ObjectId(contentId),
        userId: asId(req.userId)
    });

    if (!content) {
        res.status(404).json({
            message: "Content not found or you don't have permission to delete it"
        });
        return;
    }

    await ContentModel.deleteOne({
        _id: new mongoose.Types.ObjectId(contentId)
    });

    res.json({
        message: "Deleted"
    });
});

app.get("/api/v1/brain/share", userMiddleware, async (req, res) => {
    const link = await LinkModel.findOne({ userId: asId(req.userId) });
    res.json({
        share: Boolean(link),
        hash: link?.hash ?? null
    });
});

app.post("/api/v1/brain/share", userMiddleware, async (req, res) => {
    const share = req.body.share;
    if (share) {
        const existingLink = await LinkModel.findOne({ userId: asId(req.userId) });
        if (existingLink) {
            res.json({ hash: existingLink.hash });
            return;
        }
        const hash = random(10);
        await LinkModel.create({
            userId: asId(req.userId),
            hash
        });

        res.json({ hash });
    } else {
        await LinkModel.deleteOne({ userId: asId(req.userId) });
        res.json({ message: "Sharing disabled" });
    }
});

app.get("/api/v1/brain/:shareLink", async (req, res) => {
    const hash = req.params.shareLink;

    const link = await LinkModel.findOne({ hash });

    if (!link) {
        res.status(404).json({
            message: "Sorry incorrect input"
        });
        return;
    }

    const [content, user] = await Promise.all([
        ContentModel.find({ userId: link.userId }),
        UserModel.findOne({ _id: link.userId })
    ]);

    if (!user) {
        res.status(404).json({
            message: "user not found, error should ideally not happen"
        });
        return;
    }

    res.json({
        username: user.username,
        content
    });
});

app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
});
