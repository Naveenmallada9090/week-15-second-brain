import bcrypt from "bcryptjs";
import { ContentModel, LinkModel, UserModel } from "./db.js";
import { random } from "./utils.js";

const DEMO_USERNAME = process.env.DEMO_USERNAME || "demo";
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "demo1234";

const demoContent = [
    {
        title: "What the heck is the event loop anyway?",
        link: "https://www.youtube.com/watch?v=8aGhZQkoFbQ",
        type: "youtube",
        pinned: true
    },
    {
        title: "JavaScript in 100 seconds",
        link: "https://www.youtube.com/watch?v=W6NZfCO5SIk",
        type: "youtube",
        pinned: false
    },
    {
        title: "Me at the zoo (the first YouTube video)",
        link: "https://www.youtube.com/watch?v=jNQXAC9IVRw",
        type: "youtube",
        pinned: false
    },
    {
        title: "React 19 is out",
        link: "https://twitter.com/reactjs/status/1719479070872895744",
        type: "twitter",
        pinned: false
    },
    {
        title: "Dan Abramov on learning in public",
        link: "https://twitter.com/dan_abramov/status/977243454548361216",
        type: "twitter",
        pinned: false
    },
    {
        title: "MDN — The event loop",
        link: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Event_loop",
        type: "document",
        pinned: true
    },
    {
        title: "React docs — Learn React",
        link: "https://react.dev/learn",
        type: "document",
        pinned: false
    },
    {
        title: "TypeScript handbook",
        link: "https://www.typescriptlang.org/docs/handbook/intro.html",
        type: "document",
        pinned: false
    },
    {
        title: "Tailwind CSS docs",
        link: "https://tailwindcss.com/docs",
        type: "link",
        pinned: false
    },
    {
        title: "MongoDB manual",
        link: "https://www.mongodb.com/docs/",
        type: "link",
        pinned: false
    },
    {
        title: "JavaScript",
        link: "javascript",
        type: "tag",
        pinned: false
    },
    {
        title: "System design",
        link: "system-design",
        type: "tag",
        pinned: false
    }
];

async function seed() {
    // Idempotent: wipe the demo account and recreate it from scratch.
    const existing = await UserModel.findOne({ username: DEMO_USERNAME });
    if (existing) {
        await ContentModel.deleteMany({ userId: existing._id });
        await LinkModel.deleteMany({ userId: existing._id });
        await UserModel.deleteOne({ _id: existing._id });
        console.log(`Removed previous "${DEMO_USERNAME}" account`);
    }

    const user = await UserModel.create({
        username: DEMO_USERNAME,
        password: await bcrypt.hash(DEMO_PASSWORD, 10)
    });

    await ContentModel.insertMany(
        demoContent.map((item) => ({ ...item, userId: user._id, tags: [] }))
    );

    const hash = random(10);
    await LinkModel.create({ userId: user._id, hash });

    console.log("");
    console.log("Demo data ready");
    console.log(`  username: ${DEMO_USERNAME}`);
    console.log(`  password: ${DEMO_PASSWORD}`);
    console.log(`  notes:    ${demoContent.length}`);
    console.log(`  share:    /share/${hash}`);
    console.log("");

    process.exit(0);
}

seed().catch((error) => {
    console.error("Seeding failed:", error);
    process.exit(1);
});
