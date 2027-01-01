import {
  ChannelType,
  Client,
  Events,
  GatewayIntentBits,
  ThreadAutoArchiveDuration,
  type CategoryChannel,
  type Guild,
  type TextChannel,
  type ThreadChannel,
} from 'discord.js';
import { and, eq } from 'drizzle-orm';
import { getDb } from '../db/index.js';
import { courseMessages, discordThreads } from '../db/schema.js';
import { getEnv } from '../env.js';

const CATEGORY_NAME = 'Course Doubts';

let client: Client | null = null;
let readyPromise: Promise<Client | null> | null = null;
const threadLocks = new Map<string, Promise<ThreadChannel | null>>();

function sanitizeChannelName(slug: string): string {
  const cleaned = slug
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
  return cleaned || 'course-doubts';
}

function buildThreadName(studentName: string, studentEmail: string): string {
  const base = `${studentName || 'Student'} (${studentEmail})`.replace(/\s+/g, ' ').trim();
  return base.slice(0, 95) || 'Student Doubt';
}

/**
 * Starts the Discord bot singleton if DISCORD_BOT_TOKEN and DISCORD_GUILD_ID are configured.
 * Safe no-op when unconfigured so local/CI environments without Discord still run normally.
 */
export function startDiscordBot(): Promise<Client | null> {
  if (readyPromise) return readyPromise;

  const env = getEnv();
  const token = env.DISCORD_BOT_TOKEN?.trim();
  const guildId = env.DISCORD_GUILD_ID?.trim();
  if (!token || !guildId) {
    console.warn('[discord] Bot disabled: missing DISCORD_BOT_TOKEN or DISCORD_GUILD_ID');
    return Promise.resolve(null);
  }

  console.log('[discord] Starting bot login...');

  readyPromise = new Promise<Client | null>((resolve) => {
    let settled = false;
    const finish = (value: Client | null) => {
      if (settled) return;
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
      if (message.author.bot) return;
      if (!message.channel.isThread()) return;

      const content = message.content.trim();
      if (!content) return;

      void (async () => {
        try {
          const db = getDb();
          const [mapping] = await db
            .select()
            .from(discordThreads)
            .where(eq(discordThreads.threadId, message.channel.id))
            .limit(1);

          if (!mapping) return;

          const senderName =
            message.member?.displayName ||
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
        } catch (err) {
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

async function getOrCreateCategory(guild: Guild): Promise<CategoryChannel | null> {
  const channels = await guild.channels.fetch();
  const existing = channels.find(
    (ch): ch is CategoryChannel =>
      ch !== null &&
      ch.type === ChannelType.GuildCategory &&
      ch.name.toLowerCase() === CATEGORY_NAME.toLowerCase()
  );
  if (existing) return existing;

  return guild.channels.create({
    name: CATEGORY_NAME,
    type: ChannelType.GuildCategory,
  });
}

async function getOrCreateCourseChannel(
  guild: Guild,
  category: CategoryChannel | null,
  courseSlug: string,
  courseTitle: string
): Promise<TextChannel> {
  const channelName = sanitizeChannelName(courseSlug);
  const channels = await guild.channels.fetch();
  const existing = channels.find(
    (ch): ch is TextChannel =>
      ch !== null &&
      ch.type === ChannelType.GuildText &&
      ch.name === channelName &&
      (!category || ch.parentId === category.id)
  );
  if (existing) return existing;

  return guild.channels.create({
    name: channelName,
    type: ChannelType.GuildText,
    parent: category?.id,
    topic: `Student doubts for ${courseTitle}`.slice(0, 1024),
  });
}

async function resolveStudentThread(params: {
  guild: Guild;
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
}): Promise<ThreadChannel | null> {
  const activeClient = client;
  if (!activeClient) return null;

  const db = getDb();
  const [existing] = await db
    .select()
    .from(discordThreads)
    .where(
      and(
        eq(discordThreads.courseId, params.courseId),
        eq(discordThreads.studentId, params.studentId)
      )
    )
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
    } catch {
      // Thread was deleted in Discord; recreate below.
    }
  }

  const category = await getOrCreateCategory(params.guild);
  const courseChannel = await getOrCreateCourseChannel(
    params.guild,
    category,
    params.courseSlug,
    params.courseTitle
  );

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

/**
 * Forwards a student's course doubt to their dedicated Discord thread.
 * Safe no-op if Discord is not configured or not yet connected.
 */
export async function forwardStudentMessageToDiscord(params: {
  courseId: string;
  courseSlug: string;
  courseTitle: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  lessonTitle?: string | null;
  content: string;
}): Promise<void> {
  const env = getEnv();
  if (!env.DISCORD_BOT_TOKEN || !env.DISCORD_GUILD_ID) return;

  const activeClient = client ?? (await startDiscordBot());
  if (!activeClient) return;

  const guild = await activeClient.guilds.fetch(env.DISCORD_GUILD_ID);
  const lockKey = `${params.courseId}:${params.studentId}`;

  const pending = threadLocks.get(lockKey);
  const threadPromise = (pending ? pending.catch(() => null) : Promise.resolve(null)).then(() =>
    resolveStudentThread({
      guild,
      courseId: params.courseId,
      courseSlug: params.courseSlug,
      courseTitle: params.courseTitle,
      studentId: params.studentId,
      studentName: params.studentName,
      studentEmail: params.studentEmail,
    })
  );
  threadLocks.set(lockKey, threadPromise);

  try {
    const thread = await threadPromise;
    if (!thread) return;

    const body = params.content.slice(0, 2000);
    await thread.send({
      content: body,
      allowedMentions: { parse: [] },
    });
  } finally {
    if (threadLocks.get(lockKey) === threadPromise) {
      threadLocks.delete(lockKey);
    }
  }
}
