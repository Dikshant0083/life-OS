package app.lifeos;

import app.lifeos.auth.AuthDtos.*;
import app.lifeos.auth.AuthService;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@SpringBootTest(properties = "spring.mail.host=mail.test")
@ActiveProfiles("test")
class EmailCodesTest {
    @Autowired AuthService auth;
    @MockitoBean JavaMailSender mail;

    @Test
    void theEmailedCodeResetsThePasswordButCannotBeGuessed() {
        assertThat(register("code@lifeos.app").devVerificationCode()).isNull(); // never in the response once email works
        verify(mail, timeout(5000)).send(any(SimpleMailMessage.class)); // sent in the background
        ForgotPasswordRequest forgot = new ForgotPasswordRequest("code@lifeos.app");
        assertThat(auth.forgotPassword(forgot)).isNull();
        String code = lastCode();
        for (int i = 0; i < 5; i++) {
            assertThatThrownBy(() -> reset(code.equals("000000") ? "111111" : "000000")).hasMessage("Invalid verification code");
        }
        assertThatThrownBy(() -> reset(code)).hasMessageContaining("Too many wrong codes");

        auth.forgotPassword(forgot);
        reset(lastCode());
        assertThat(auth.login(new LoginRequest("code@lifeos.app", "NewSecret@1"))).isNotNull();

        for (int i = 0; i < 3; i++) auth.forgotPassword(forgot);
        assertThatThrownBy(() -> auth.forgotPassword(forgot)).hasMessageContaining("Too many codes");
    }

    @Test
    void aFailedEmailIsReportedButTheAccountIsStillMade() {
        doThrow(new MailSendException("down")).when(mail).send(any(SimpleMailMessage.class));
        assertThat(register("down@lifeos.app").accessToken()).isNotBlank();
        assertThatThrownBy(() -> auth.resendVerification(new ForgotPasswordRequest("down@lifeos.app")))
                .hasMessageContaining("could not send the email");
    }

    private AuthResponse register(String email) {
        return auth.register(new RegisterRequest("Test User", email, "Secret@123", null, null));
    }

    private void reset(String code) {
        auth.resetPassword(new ResetPasswordRequest("code@lifeos.app", code, "NewSecret@1"));
    }

    private String lastCode() {
        ArgumentCaptor<SimpleMailMessage> sent = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mail, atLeastOnce()).send(sent.capture());
        return sent.getValue().getText().replaceAll("\\D*(\\d{6}).*", "$1");
    }
}
