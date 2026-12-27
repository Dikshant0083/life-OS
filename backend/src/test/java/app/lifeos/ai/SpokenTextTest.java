package app.lifeos.ai;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.time.ZonedDateTime;

import static org.assertj.core.api.Assertions.assertThat;

class SpokenTextTest {
    // A Wednesday, 10:30
    private static final ZonedDateTime NOW = ZonedDateTime.parse("2026-12-16T10:30:00+05:30[Asia/Kolkata]");

    @ParameterizedTest
    @CsvSource(delimiter = '|', textBlock = """
            kal subah 8 baje doodh lena yaad dilana              | 2026-12-17T08:00 | Doodh lena
            mujhe shaam ko 6 baje gym jana hai yaad dila dena    | 2026-12-16T18:00 | Gym jana hai
            parso raat saade 9 baje mummy ko call karna          | 2026-12-18T21:30 | Mummy ko call karna
            aaj raat ko dawai lena                               | 2026-12-16T21:00 | Dawai lena
            shukravar ko 11 baje bank jana                       | 2026-12-18T11:00 | Bank jana
            20 tarikh ko passport office jana                    | 2026-12-20T09:00 | Passport office jana
            Remind me to call mom tomorrow at 5 pm               | 2026-12-17T17:00 | Call mom
            remind me to call mom at 7:15 am                     | 2026-12-17T07:15 | Call mom
            Remind me to buy 2 kg rice on Saturday               | 2026-12-19T09:00 | Buy 2 kg rice
            Schedule 2 hours of Java study tomorrow              | 2026-12-17T09:00 | 2 hours of Java study
            submit report                                        | 2026-12-16T11:00 | Submit report
            """)
    void readsDayTimeAndTitle(String said, String start, String title) {
        assertThat(SpokenText.start(said, NOW).toLocalDateTime()).hasToString(start);
        assertThat(SpokenText.title(said)).isEqualTo(title);
    }
}
