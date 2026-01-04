// ===== Discord.js & File System =====
const { 
    Client, GatewayIntentBits, Partials, EmbedBuilder, ActionRowBuilder, 
    ButtonBuilder, ButtonStyle, ChannelType, Events, PermissionsBitField 
} = require("discord.js");
const fs = require("fs");

// ===== Client Setup =====
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds, 
        GatewayIntentBits.GuildMessages, 
        GatewayIntentBits.MessageContent, 
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessageReactions
    ],
    partials: [Partials.Channel, Partials.Message, Partials.Reaction, Partials.User]
});

// ===== JSON Config =====
const configFile = "./config.json";
let config = {};
if (fs.existsSync(configFile)) {
    config = JSON.parse(fs.readFileSync(configFile, "utf8"));
} else {
    fs.writeFileSync(configFile, JSON.stringify(config, null, 4));
}

function saveConfig() {
    fs.writeFileSync(configFile, JSON.stringify(config, null, 4));
}

// ===== Bot Online =====
client.once("ready", () => {
    console.log(`✅ Bot u kyç si: ${client.user.tag}`);
});

// ===== Message Commands =====
client.on("messageCreate", async message => {
    if (!message.content || !message.member) return;
    if (message.author.bot) return;
    if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) return;

    // ===== !welcomeconfig =====
    if (message.content.startsWith("!welcomeconfig")) {
        const args = message.content.split(" ").slice(1);
        const channelMention = message.mentions.channels.first();
        const text = args.slice(1).join(" ");
        if (!channelMention || !text) return message.reply(
            "🛑 Shembull: !welcomeconfig #kanali Teksti\n[user] [userName] [memberCount] [server]"
        );

        config.welcome = { channelId: channelMention.id, text };
        saveConfig();
        message.reply("✅ Welcome u konfigura!");
    }

    // ===== !autorole =====
    if (message.content.startsWith("!autorole")) {
        const role = message.mentions.roles.first();
        if (!role) return message.reply("🛑 Shembull: !autorole @Roli");

        config.autorole = role.id;
        saveConfig();
        message.reply(`✅ Autorole u vendos: ${role.name}`);
    }

    // ===== Ticket Config =====
    if (message.content.startsWith("!ticketconfig")) {
        const channel = message.mentions.channels.first();
        const role = message.mentions.roles.first();
        if (!channel || !role) return message.reply("🛑 !ticketconfig #kanali @TicketAdmin");

        config.ticket = { channelId: channel.id, roleId: role.id, ticketCount: 0 };
        saveConfig();

        const embed = new EmbedBuilder()
            .setTitle("🎫 Sistemi i Ticket-ve")
            .setDescription("Kliko butonin për të krijuar ticket.")
            .setColor(0x00ff00);

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId("create_ticket")
                .setLabel("Krijo Ticket")
                .setStyle(ButtonStyle.Primary)
        );

        channel.send({ embeds: [embed], components: [row] });
        message.reply("✅ Ticket sistemi u vendos!");
    }

    // ===== Embed =====
    if (message.content.startsWith("!embed")) {
        const args = message.content.split(" ").slice(1);
        const channel = message.mentions.channels.first();
        const color = args[1]?.startsWith("#") ? args[1] : "#00ff00";
        const text = args.slice(2).join(" ");
        if (!channel || !text) return message.reply("🛑 !embed #kanali #FF0000 Teksti");

        channel.send({ embeds: [new EmbedBuilder().setDescription(text).setColor(color)] });
    }

    // ===== Reaction Role =====
    if (message.content.startsWith("!reactionrole")) {
        const args = message.content.split(" ").slice(1);
        const messageId = args[0];
        const emoji = args[1];
        const role = message.mentions.roles.first();
        if (!messageId || !emoji || !role) return message.reply("🛑 !reactionrole <messageID> <emoji> @role");

        const targetMessage = await message.channel.messages.fetch(messageId);
        await targetMessage.react(emoji);

        if (!config.reactionRoles) config.reactionRoles = [];
        config.reactionRoles.push({ messageId, emoji, roleId: role.id });
        saveConfig();

        message.reply("✅ Reaction role u shtua!");
    }

    // ===== Purge =====
    if (message.content.startsWith("!purge")) {
        const arg = message.content.split(" ")[1];
        if (!arg) return message.reply("🛑 !purge <numri> | all");

        if (arg === "all") {
            const msgs = await message.channel.messages.fetch({ limit: 100 });
            await message.channel.bulkDelete(msgs);
        } else {
            await message.channel.bulkDelete(parseInt(arg) + 1);
        }
    }

    // ===== Control Help =====
    if (message.content === "!controlhelp") {
        const embed = new EmbedBuilder()
            .setTitle("📜 Komandat")
            .setColor(0x00ffff)
            .setDescription(`
!welcomeconfig
!autorole
!ticketconfig
!embed
!reactionrole
!purge
            `);

        message.reply({ embeds: [embed] });
    }
});

// ===== Guild Member Add =====
client.on("guildMemberAdd", async member => {

    if (config.autorole) {
        const role = member.guild.roles.cache.get(config.autorole);
        if (role) await member.roles.add(role).catch(() => {});
    }

    if (!config.welcome) return;
    const channel = member.guild.channels.cache.get(config.welcome.channelId);
    if (!channel) return;

    let text = config.welcome.text
        .replace(/\[user\]/gi, `<@${member.id}>`)
        .replace(/\[userName\]/gi, member.user.username)
        .replace(/\[memberCount\]/gi, member.guild.memberCount.toString())
        .replace(/\[server\]/gi, member.guild.name);

    channel.send(text);
});

// ===== Reaction Role Events =====
client.on("messageReactionAdd", async (reaction, user) => {
    if (user.bot) return;
    if (reaction.partial) await reaction.fetch();

    const rr = config.reactionRoles?.find(r =>
        r.messageId === reaction.message.id &&
        r.emoji === reaction.emoji.name
    );
    if (!rr) return;

    const member = reaction.message.guild.members.cache.get(user.id);
    const role = reaction.message.guild.roles.cache.get(rr.roleId);
    if (member && role) member.roles.add(role);
});

client.on("messageReactionRemove", async (reaction, user) => {
    if (user.bot) return;
    if (reaction.partial) await reaction.fetch();

    const rr = config.reactionRoles?.find(r =>
        r.messageId === reaction.message.id &&
        r.emoji === reaction.emoji.name
    );
    if (!rr) return;

    const member = reaction.message.guild.members.cache.get(user.id);
    const role = reaction.message.guild.roles.cache.get(rr.roleId);
    if (member && role) member.roles.remove(role);
});

// ===== LOGIN =====
client.login(process.env.TOKEN);
