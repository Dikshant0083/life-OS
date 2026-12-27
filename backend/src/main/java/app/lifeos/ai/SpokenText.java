package app.lifeos.ai;

import java.time.*;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Finds the day, time and title in an English or Hinglish sentence, such as "kal subah 8 baje doodh lena yaad dilana". */
final class SpokenText {
    private SpokenText() {}

    private static final String[] WEEKDAYS = {
            "monday|somvar|somwar", "tuesday|mangalvar|mangalwar", "wednesday|budhvar|budhwar", "thursday|guruvar|guruwar",
            "friday|shukravar|shukrawar", "saturday|shanivar|shaniwar", "sunday|ravivar|raviwar|itwar"};
    private static final String MORNING = "subah|morning";
    private static final String AFTERNOON = "dopahar|dopeher|afternoon";
    private static final String EVENING = "shaam|sham|evening";
    private static final String NIGHT = "raat|tonight|night";
    private static final String PART = "(?:" + MORNING + "|" + AFTERNOON + "|" + EVENING + "|" + NIGHT + ")";
    private static final String CLOCK =
            "(?:\\bat\\s+)?\\b(?<half>saade\\s+|sadhe\\s+)?(?<h>\\d{1,2})(?:[:.](?<m>\\d{2}))?\\s*(?<unit>am|pm|a\\.m\\.?|p\\.m\\.?|baje|o'?clock)(?![a-z])"
            + "|\\bat\\s+(?<h2>\\d{1,2})(?::(?<m2>\\d{2}))?\\b(?!\\s*(?:rs|rupees|%))";
    private static final Pattern CLOCK_PATTERN = Pattern.compile(CLOCK, Pattern.CASE_INSENSITIVE);
    private static final Pattern DAY_OF_MONTH =
            Pattern.compile("\\bon\\s+(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\b(?![:.]\\d)|\\b(\\d{1,2})\\s*(?:tarikh|tareekh)\\b", Pattern.CASE_INSENSITIVE);

    static boolean word(String text, String alternatives) {
        return Pattern.compile("\\b(?:" + alternatives + ")\\b", Pattern.CASE_INSENSITIVE).matcher(text).find();
    }

    /** Null when no day of the month from 1 to 28 is named. */
    static Integer dayOfMonth(String text) {
        Matcher m = DAY_OF_MONTH.matcher(text);
        if (!m.find()) return null;
        int d = Integer.parseInt(m.group(1) != null ? m.group(1) : m.group(2));
        return d >= 1 && d <= 28 ? d : null;
    }

    /** Null when no day is named. */
    static LocalDate day(String text, LocalDate today) {
        if (word(text, "parso|parson|day after tomorrow")) return today.plusDays(2);
        if (word(text, "kal|tomorrow")) return today.plusDays(1);
        if (word(text, "aaj|today|tonight")) return today;
        for (int i = 0; i < WEEKDAYS.length; i++) {
            if (word(text, WEEKDAYS[i])) return today.with(TemporalAdjusters.nextOrSame(DayOfWeek.of(i + 1)));
        }
        Integer d = dayOfMonth(text);
        if (d == null) return null;
        LocalDate date = today.withDayOfMonth(d);
        return date.isBefore(today) ? date.plusMonths(1) : date;
    }

    /** Null when no time is named. */
    static LocalTime time(String text) {
        boolean morning = word(text, MORNING), afternoon = word(text, AFTERNOON), evening = word(text, EVENING), night = word(text, NIGHT);
        Matcher m = CLOCK_PATTERN.matcher(text);
        if (m.find()) {
            int h = Integer.parseInt(m.group("h") != null ? m.group("h") : m.group("h2"));
            String minutes = m.group("m") != null ? m.group("m") : m.group("m2");
            int min = m.group("half") != null ? 30 : minutes == null ? 0 : Integer.parseInt(minutes);
            if (h <= 23 && min <= 59) {
                String unit = m.group("unit") == null ? "" : m.group("unit").toLowerCase(Locale.ROOT);
                if (h == 0 || h > 12) return LocalTime.of(h, min);
                if (unit.startsWith("a") || morning) return LocalTime.of(h % 12, min);
                if (night && h == 12) return LocalTime.of(23, 59); // "raat 12 baje" is the end of that day
                if (night && h < 5) return LocalTime.of(h, min);
                boolean pm = unit.startsWith("p") || afternoon || evening || night || h < 7 || h == 12;
                return LocalTime.of(pm ? h % 12 + 12 : h, min);
            }
        }
        if (morning) return LocalTime.of(8, 0);
        if (afternoon) return LocalTime.of(13, 0);
        if (evening) return LocalTime.of(18, 0);
        if (night) return LocalTime.of(21, 0);
        return null;
    }

    /** A time that has already passed today means tomorrow, unless the day was named. */
    static ZonedDateTime start(String text, ZonedDateTime now) {
        LocalDate day = day(text, now.toLocalDate());
        LocalTime time = time(text);
        if (time == null) {
            ZonedDateTime nine = (day == null ? now.toLocalDate() : day).atTime(9, 0).atZone(now.getZone());
            return nine.isBefore(now) ? now.plusHours(1).truncatedTo(ChronoUnit.HOURS) : nine;
        }
        ZonedDateTime at = (day == null ? now.toLocalDate() : day).atTime(time).atZone(now.getZone());
        return day == null && at.isBefore(now) ? at.plusDays(1) : at;
    }

    /** The sentence without the command, day and time words. */
    static String title(String raw) {
        String days = "day after tomorrow|tomorrow|today|kal|aaj|parson?|" + String.join("|", WEEKDAYS);
        String cleaned = raw
                .replaceAll("(?i)\\b(?:mujhe|mujhko|please)\\b", " ")
                .replaceAll("(?i)\\b(?:remind me(?: to| about)?|yaad (?:dila\\w*|kara\\w*)(?: (?:do|dena|dijiye))?|reminder (?:laga\\w*|set)(?: (?:do|dena|karo|kar do))?)\\b", " ")
                .replaceAll("(?i)" + CLOCK.replaceAll("\\?<\\w+>", "?:"), " ")
                .replaceAll("(?i)\\b(?:in the |this |at )?" + PART + "\\b(?:\\s+ko\\b)?", " ")
                .replaceAll("(?i)" + DAY_OF_MONTH.pattern() + "(?:\\s+ko\\b)?", " ")
                .replaceAll("(?i)\\b(?:on |by |next |this )?(?:" + days + ")\\b(?:\\s+(?:ko|ke liye)\\b)?", " ")
                .replaceAll("\\s+", " ").trim()
                .replaceAll("(?i)^(?:schedule|create a|create|add|ko|ki)\\s+", "")
                .replaceAll("(?i)\\s+(?:ko|ki|ke liye)$|[\\s,.]+$", "").trim();
        return cleaned.isEmpty() ? "Focus Task" : Character.toUpperCase(cleaned.charAt(0)) + cleaned.substring(1);
    }
}
