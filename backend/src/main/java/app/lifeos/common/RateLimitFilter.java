package app.lifeos.common;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

@Component
public class RateLimitFilter extends OncePerRequestFilter {
    private record Window(long epochMinute, AtomicInteger count) {}
    private final Map<String, Window> windows = new ConcurrentHashMap<>();

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String path = req.getRequestURI();
        // Each kind is counted on its own: loading a few screens must not use up the chat's limit
        String kind = path.startsWith("/api/v1/auth/") ? "auth" : path.startsWith("/api/v1/ai/") ? "ai" : "api";
        int limit = switch (kind) { case "auth" -> 30; case "ai" -> 40; default -> 180; };
        // Render is behind Cloudflare, so the plain address is a Cloudflare one that many callers share.
        // Cloudflare refuses requests that bring this header themselves; on a host without Cloudflare it could be faked.
        String caller = req.getHeader("CF-Connecting-IP");
        String key = (caller != null ? caller : req.getRemoteAddr()) + ":" + kind;
        long minute = Instant.now().getEpochSecond() / 60;

        Window w = windows.compute(key, (k, existing) -> {
            if (existing == null || existing.epochMinute() != minute) {
                return new Window(minute, new AtomicInteger(1));
            }
            existing.count().incrementAndGet();
            return existing;
        });

        if (w.count().get() > limit) {
            res.setStatus(429);
            res.setContentType(MediaType.APPLICATION_JSON_VALUE);
            res.getWriter().write("{\"code\":\"RATE_LIMITED\",\"message\":\"Too many requests. Please slow down.\"}");
            return;
        }
        chain.doFilter(req, res);
    }
}
