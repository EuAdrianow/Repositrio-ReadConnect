package com.readconnect.backend.config;

import com.readconnect.backend.security.OpaqueTokenAuthenticationFilter;
import com.readconnect.backend.service.AuthService;
import java.util.List;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.crypto.password.Pbkdf2PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
@EnableMethodSecurity
@EnableScheduling
public class SecurityConfig {
    @Bean
    PasswordEncoder passwordEncoder() {
        return new Pbkdf2PasswordEncoder("", 16, 600000,
            Pbkdf2PasswordEncoder.SecretKeyFactoryAlgorithm.PBKDF2WithHmacSHA256);
    }

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http, AuthService auth) throws Exception {
        return http
            .cors(c -> c.configurationSource(corsConfigurationSource()))
            .csrf(c -> c.disable())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .exceptionHandling(e -> e
                .authenticationEntryPoint((req, res, ex) -> {
                    res.setStatus(401);
                    res.setContentType("application/json");
                    res.getWriter().write("{\"erro\":\"Autenticacao necessaria\"}");
                })
                .accessDeniedHandler((req, res, ex) -> {
                    res.setStatus(403);
                    res.setContentType("application/json");
                    res.getWriter().write("{\"erro\":\"Acesso negado\"}");
                }))
            .addFilterBefore(new OpaqueTokenAuthenticationFilter(auth), UsernamePasswordAuthenticationFilter.class)
            .authorizeHttpRequests(a -> a
                .requestMatchers(HttpMethod.GET, "/api/status", "/actuator/health", "/api/midia/publica/*").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/auth/cadastro", "/api/auth/login", "/api/auth/demo",
                    "/api/moderacao/recursos/consultar", "/api/moderacao/recursos/enviar").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/auth/me", "/api/auth/permissoes/admin",
                    "/api/auth/permissoes/raiz", "/api/auth/permissoes/interacao").authenticated()
                .requestMatchers(HttpMethod.POST, "/api/auth/logout", "/api/auth/logout-todos").authenticated()
                .requestMatchers("/api/usuarios/**", "/api/moderacao/**").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/personalizacao/**", "/api/midia/disponibilidade").authenticated()
                .requestMatchers("/api/personalizacao/**", "/api/midia/**", "/api/estatisticas", "/api/estatisticas/**").hasAnyRole("LEITOR", "ADMIN", "SUPER_ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/biblioteca/**").authenticated()
                .requestMatchers("/api/biblioteca/**").hasAnyRole("ADMIN", "SUPER_ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/analises/**").authenticated()
                .requestMatchers("/api/analises/**").hasAnyRole("LEITOR", "ADMIN", "SUPER_ADMIN")
                .requestMatchers(HttpMethod.GET, "/api/comunidade/**").authenticated()
                .requestMatchers("/api/comunidade/**").hasAnyRole("LEITOR", "ADMIN", "SUPER_ADMIN")
                .requestMatchers("/api/comunicacao/**").hasAnyRole("LEITOR", "ADMIN", "SUPER_ADMIN")
                .anyRequest().denyAll())
            .build();
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration c = new CorsConfiguration();
        c.setAllowedOrigins(List.of("http://localhost:4200"));
        c.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        c.setAllowedHeaders(List.of("Accept", "Content-Type", "Authorization"));
        UrlBasedCorsConfigurationSource s = new UrlBasedCorsConfigurationSource();
        s.registerCorsConfiguration("/api/**", c);
        return s;
    }
}
