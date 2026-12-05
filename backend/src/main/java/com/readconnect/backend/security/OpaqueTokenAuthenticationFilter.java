package com.readconnect.backend.security;
import com.readconnect.backend.service.AuthService;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.List;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.server.ResponseStatusException;
public class OpaqueTokenAuthenticationFilter extends OncePerRequestFilter {
    private final AuthService auth;
    public OpaqueTokenAuthenticationFilter(AuthService auth) {
        this.auth=auth;
    }
    @Override protected void doFilterInternal(HttpServletRequest request,HttpServletResponse response,FilterChain chain) throws ServletException,IOException {
        String header=request.getHeader("Authorization");
        if(header!=null) {
            try {
                var perfil=auth.me(header);
                var authentication=UsernamePasswordAuthenticationToken.authenticated(perfil,null,List.of(new SimpleGrantedAuthority("ROLE_"+perfil.tipo().name())));
                var context=SecurityContextHolder.createEmptyContext();
                context.setAuthentication(authentication);
                SecurityContextHolder.setContext(context);
            }
            catch(ResponseStatusException e) {
                SecurityContextHolder.clearContext();
                response.setStatus(401);
                response.setContentType("application/json");
                response.getWriter().write("{\"erro\":\"Sessao invalida ou expirada\"}");
                return;
            }
        }
        chain.doFilter(request,response);
    }
}
