package app.lifeos;

import app.lifeos.common.RateLimitFilter;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.assertj.core.api.Assertions.assertThat;

class RateLimitFilterTest {
    private final RateLimitFilter filter = new RateLimitFilter();

    @Test
    void loadingScreensDoesNotUseUpTheChatLimit() throws Exception {
        for (int i = 0; i < 100; i++) assertThat(status("/api/v1/tasks")).isEqualTo(200);
        assertThat(status("/api/v1/ai/chat")).isEqualTo(200);
        for (int i = 0; i < 90; i++) status("/api/v1/ai/chat"); // may cross into a new minute, so well over the limit of 40
        assertThat(status("/api/v1/ai/chat")).isEqualTo(429);
        caller = "203.0.113.7";
        assertThat(status("/api/v1/ai/chat")).isEqualTo(200); // someone else behind the same Cloudflare address
    }

    private String caller = "203.0.113.5";

    private int status(String path) throws Exception {
        var res = new MockHttpServletResponse();
        var req = new MockHttpServletRequest("GET", path);
        req.addHeader("CF-Connecting-IP", caller);
        filter.doFilter(req, res, new MockFilterChain());
        return res.getStatus();
    }
}
