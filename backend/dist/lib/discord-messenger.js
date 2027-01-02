import { ChannelType, Client, DiscordAPIError, Events, GatewayIntentBits, RESTJSONErrorCodes, ThreadAutoArchiveDuration, } from 'discord.js';
import { and, desc, eq } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { courseMessages, discordThreads } from '../db/schema.js';
import { getEnv } from '../env.js';
const CATEGORY_NAME = 'Course Doubts';
let client = null;
let readyPromise = null;
const threadLocks = new Map();
function sanitizeChannelName(slug) {
    const cleaned = slug
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 90);
    return cleaned || 'course-doubts';
}
function buildThreadName(studentName, studentEmail) {
    const base = `${studentName || 'Student'} (${studentEmail})`.replace(/\s+/g, ' ').trim();
    return base.slice(0, 95) || 'Student Doubt';
}
/**
 * Starts the Discord bot singleton if DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are configured.
 * Safe no-op when unconfigured so local/CI environments without Discord still run normally.
 */
export function startDiscordBot() {
    if (readyPromise)
        return readyPromise;
    const env = getEnv();
    const token = env.DISCORD_BOT_TOKEN?.trim();
    const guildId = env.DISCORD_GUILD_ID?.trim();
    if (!token || !guildId) {
        console.warn('[discord] Bot disabled: missing DISCORD_BOT_TOKEN or DISCORD_GUILD_ID');
        return Promise.resolve(null);
    }
    console.log('[discord] Starting bot login...');
    readyPromise = new Promise((resolve) => {
        let settled = false;
        const finish = (value) => {
            if (settled)
                return;
            settled = true;
            clearTimeout(loginTimer);
            resolve(value);
        };
        const loginTimer = setTimeout(() => {
            console.error('[discord] Bot login timed out after 20s (gateway unreachable or rate-limited)');
            finish(null);
        }, 20_000);
        const bot = new Client({
            intents: [
                GatewayIntentBits.Guilds,
                GatewayIntentBits.GuildMessages,
                GatewayIntentBits.MessageContent,
            ],
        });
        bot.once(Events.ClientReady, (readyClient) => {
            client = readyClient;
            console.log(`Discord Course Messenger connected as ${readyClient.user.tag}`);
            finish(readyClient);
        });
        bot.on(Events.MessageCreate, (message) => {
            if (message.author.bot)
                return;
            if (!message.channel.isThread())
                return;
            const content = message.content.trim();
            if (!content)
                return;
            void (async () => {
                try {
                    const db = getDb();
                    const [mapping] = await db
                        .select()
                        .from(discordThreads)
                        .where(eq(discordThreads.threadId, message.channel.id))
                        .limit(1);
                    if (!mapping)
                        return;
                    const senderName = message.member?.displayName ||
                        message.author.displayName ||
                        message.author.username ||
                        'Swapnil Sir';
                    await db.insert(courseMessages).values({
                        courseId: mapping.courseId,
                        studentId: mapping.studentId,
                        senderRole: 'admin',
                        senderName: senderName.slice(0, 120),
                        lessonTitle: null,
                        content: content.slice(0, 2000),
                    });
                }
                catch (err) {
                    console.error('Discord MessageCreate sync error:', err);
                }
            })();
        });
        bot.on(Events.Error, (err) => {
            console.error('Discord client error:', err);
        });
        bot.on(Events.ShardError, (err) => {
            console.error('[discord] Shard error:', err);
        });
        bot.on(Events.Warn, (msg) => {
            console.warn('[discord] Warn:', msg);
        });
        bot.login(token).catch((err) => {
            console.error('Discord bot login failed (continuing without Discord sync):', err);
            client = null;
            readyPromise = null;
            finish(null);
        });
    });
    return readyPromise;
}
async function getOrCreateCategory(guild) {
    const channels = await guild.channels.fetch();
    const existing = channels.find((ch) => ch !== null &&
        ch.type === ChannelType.GuildCategory &&
        ch.name.toLowerCase() === CATEGORY_NAME.toLowerCase());
    if (existing)
        return existing;
    return guild.channels.create({
        name: CATEGORY_NAME,
        type: ChannelType.GuildCategory,
    });
}
async function getOrCreateCourseChannel(guild, category, courseSlug, courseTitle) {
    const channelName = sanitizeChannelName(courseSlug);
    const channels = await guild.channels.fetch();
    const existing = channels.find((ch) => ch !== null &&
        ch.type === ChannelType.GuildText &&
        ch.name === channelName &&
        (!category || ch.parentId === category.id));
    if (existing)
        return existing;
    return guild.channels.create({
        name: channelName,
        type: ChannelType.GuildText,
        parent: category?.id,
        topic: `Student doubts for ${courseTitle}`.slice(0, 1024),
    });
}
async function resolveStudentThread(params) {
    const activeClient = client;
    if (!activeClient)
        return null;
    const db = getDb();
    const [existing] = await db
        .select()
        .from(discordThreads)
        .where(and(eq(discordThreads.courseId, params.courseId), eq(discordThreads.studentId, params.studentId)))
        .limit(1);
    if (existing) {
        try {
            const ch = await activeClient.channels.fetch(existing.threadId);
            if (ch && ch.isThread()) {
                if (ch.archived) {
                    await ch.setArchived(false);
                }
                return ch;
            }
        }
        catch (err) {
            if (!(err instanceof DiscordAPIError && err.code === RESTJSONErrorCodes.UnknownChannel)) {
                throw err;
            }
            // Thread was deleted in Discord; recreate below.
        }
    }
    const category = await getOrCreateCategory(params.guild);
    const courseChannel = await getOrCreateCourseChannel(params.guild, category, params.courseSlug, params.courseTitle);
    const thread = await courseChannel.threads.create({
        name: buildThreadName(params.studentName, params.studentEmail),
        autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
        type: ChannelType.PublicThread,
        reason: `Doubt thread for ${params.studentEmail} in ${params.courseSlug}`,
    });
    await thread.send({
        content: `**New Student Thread**\n• **Student:** ${params.studentName} (\`${params.studentEmail}\`)\n• **Course:** ${params.courseTitle}\n*Reply directly in this thread — your reply will appear in the student's Course Player.*`,
        allowedMentions: { parse: [] },
    });
    await db
        .insert(discordThreads)
        .values({
        courseId: params.courseId,
        studentId: params.studentId,
        channelId: courseChannel.id,
        threadId: thread.id,
    })
        .onConflictDoUpdate({
        target: [discordThreads.courseId, discordThreads.studentId],
        set: {
            channelId: courseChannel.id,
            threadId: thread.id,
        },
    });
    return thread;
}
const DISCORD_API_BASE = 'https://discord.com/api/v10';
let restBlockedUntil = 0;
class DiscordRestError extends Error {
    status;
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}
async function discordRest(path, token, init) {
    if (Date.now() < restBlockedUntil) {
        throw new DiscordRestError(429, `Discord REST paused, skipped ${path}`);
    }
    const res = await fetch(`${DISCORD_API_BASE}${path}`, {
        ...init,
        headers: {
            Authorization: `Bot ${token}`,
            'Content-Type': 'application/json',
            ...(init?.headers ?? {}),
        },
    });
    if (res.status === 429) {
        const seconds = Number(res.headers.get('retry-after')) || 600;
        restBlockedUntil = Date.now() + seconds * 1000;
        throw new DiscordRestError(429, `Discord REST 429 ${path}, pausing ${seconds}s`);
    }
    if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new DiscordRestError(res.status, `Discord REST ${res.status} ${path}: ${text.slice(0, 200)}`);
    }
    return (await res.json());
}
async function resolveStudentThreadRest(params) {
    const db = getDb();
    const [existing] = await db
        .select()
        .from(discordThreads)
        .where(and(eq(discordThreads.courseId, params.courseId), eq(discordThreads.studentId, params.studentId)))
        .limit(1);
    if (existing) {
        try {
            const ch = await discordRest(`/channels/${existing.threadId}`, params.token);
            if (ch && ch.id) {
                if (ch.thread_metadata?.archived) {
                    await discordRest(`/channels/${existing.threadId}`, params.token, {
                        method: 'PATCH',
                        body: JSON.stringify({ archived: false }),
                    });
                }
                return existing.threadId;
            }
        }
        catch (err) {
            if (!(err instanceof DiscordRestError && err.status === 404))
                throw err;
            // Thread was deleted; recreate below.
        }
    }
    const channels = await discordRest(`/guilds/${params.guildId}/channels`, params.token);
    let category = channels.find((c) => c.type === 4 && c.name?.toLowerCase() === CATEGORY_NAME.toLowerCase());
    if (!category) {
        category = await discordRest(`/guilds/${params.guildId}/channels`, params.token, {
            method: 'POST',
            body: JSON.stringify({ name: CATEGORY_NAME, type: 4 }),
        });
    }
    const channelName = sanitizeChannelName(params.courseSlug);
    let courseChannel = channels.find((c) => c.type === 0 && c.name === channelName && (!category || c.parent_id === category.id));
    if (!courseChannel) {
        courseChannel = await discordRest(`/guilds/${params.guildId}/channels`, params.token, {
            method: 'POST',
            body: JSON.stringify({
                name: channelName,
                type: 0,
                parent_id: category.id,
                topic: `Student doubts for ${params.courseTitle}`.slice(0, 1024),
            }),
        });
    }
    const thread = await discordRest(`/channels/${courseChannel.id}/threads`, params.token, {
        method: 'POST',
        body: JSON.stringify({
            name: buildThreadName(params.studentName, params.studentEmail),
            auto_archive_duration: 10080,
            type: 11,
        }),
    });
    await discordRest(`/channels/${thread.id}/messages`, params.token, {
        method: 'POST',
        body: JSON.stringify({
            content: `**New Student Thread**\n• **Student:** ${params.studentName} (\`${params.studentEmail}\`)\n• **Course:** ${params.courseTitle}\n*Reply directly in this thread — your reply will appear in the student's Course Player.*`,
            allowed_mentions: { parse: [] },
        }),
    });
    await db
        .insert(discordThreads)
        .values({
        courseId: params.courseId,
        studentId: params.studentId,
        channelId: courseChannel.id,
        threadId: thread.id,
    })
        .onConflictDoUpdate({
        target: [discordThreads.courseId, discordThreads.studentId],
        set: {
            channelId: courseChannel.id,
            threadId: thread.id,
        },
    });
    return thread.id;
}
const caughtUp = new Set();
/**
 * Pulls recent non-bot replies from the student's Discord thread over REST
 * when the WebSocket gateway is offline (e.g. rate-limited on shared hosts),
 * and catches up each thread once after the gateway connects.
 */
export async function syncDiscordRepliesForThread(courseId, studentId) {
    const key = `${courseId}:${studentId}`;
    if (client && caughtUp.has(key))
        return;
    if (Date.now() < restBlockedUntil)
        return;
    const env = getEnv();
    const token = env.DISCORD_BOT_TOKEN?.trim();
    const guildId = env.DISCORD_GUILD_ID?.trim();
    if (!token || !guildId)
        return;
    const db = getDb();
    const [mapping] = await db
        .select()
        .from(discordThreads)
        .where(and(eq(discordThreads.courseId, courseId), eq(discordThreads.studentId, studentId)))
        .limit(1);
    if (!mapping)
        return;
    const [latestAdmin] = await db
        .select({ createdAt: courseMessages.createdAt })
        .from(courseMessages)
        .where(and(eq(courseMessages.courseId, courseId), eq(courseMessages.studentId, studentId), eq(courseMessages.senderRole, 'admin')))
        .orderBy(desc(courseMessages.createdAt))
        .limit(1);
    const cutoffMs = latestAdmin?.createdAt ? new Date(latestAdmin.createdAt).getTime() : 0;
    const messages = await discordRest(`/channels/${mapping.threadId}/messages?limit=25`, token);
    const toInsert = messages
        .filter((m) => !m.author.bot && m.content.trim().length > 0)
        .filter((m) => new Date(m.timestamp).getTime() > cutoffMs)
        .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    for (const m of toInsert) {
        const senderName = (m.author.global_name || m.author.username || 'Swapnil Sir').slice(0, 120);
        await db.insert(courseMessages).values({
            courseId,
            studentId,
            senderRole: 'admin',
            senderName,
            lessonTitle: null,
            content: m.content.trim().slice(0, 2000),
            createdAt: new Date(m.timestamp),
        });
    }
    if (client)
        caughtUp.add(key);
}
/**
 * Forwards a student's course doubt to their dedicated Discord thread.
 * Uses the live Discord WebSocket client when available, falling back to
 * Discord HTTPS REST API if the gateway is unreachable or rate-limited.
 */
export async function forwardStudentMessageToDiscord(params) {
    const env = getEnv();
    const token = env.DISCORD_BOT_TOKEN?.trim();
    const guildId = env.DISCORD_GUILD_ID?.trim();
    if (!token || !guildId)
        return;
    const activeClient = client ?? (await startDiscordBot());
    if (!activeClient) {
        const threadId = await resolveStudentThreadRest({
            token,
            guildId,
            courseId: params.courseId,
            courseSlug: params.courseSlug,
            courseTitle: params.courseTitle,
            studentId: params.studentId,
            studentName: params.studentName,
            studentEmail: params.studentEmail,
        });
        await discordRest(`/channels/${threadId}/messages`, token, {
            method: 'POST',
            body: JSON.stringify({
                content: params.content.slice(0, 2000),
                allowed_mentions: { parse: [] },
            }),
        });
        return;
    }
    const guild = await activeClient.guilds.fetch(guildId);
    const lockKey = `${params.courseId}:${params.studentId}`;
    const pending = threadLocks.get(lockKey);
    const threadPromise = (pending ? pending.catch(() => null) : Promise.resolve(null)).then(() => resolveStudentThread({
        guild,
        courseId: params.courseId,
        courseSlug: params.courseSlug,
        courseTitle: params.courseTitle,
        studentId: params.studentId,
        studentName: params.studentName,
        studentEmail: params.studentEmail,
    }));
    threadLocks.set(lockKey, threadPromise);
    try {
        const thread = await threadPromise;
        if (!thread)
            return;
        const body = params.content.slice(0, 2000);
        await thread.send({
            content: body,
            allowedMentions: { parse: [] },
        });
    }
    finally {
        if (threadLocks.get(lockKey) === threadPromise) {
            threadLocks.delete(lockKey);
        }
    }
}
