# ==========================================
# STAGE 1 : Build Spring Boot JAR (Gradle)
# ==========================================
FROM gradle:8-jdk21-alpine AS builder
WORKDIR /app

# Copier les fichiers de build pour profiter du cache Docker
COPY build.gradle* settings.gradle* ./
COPY gradle ./gradle

# Télécharger les dépendances en cache
RUN gradle dependencies --no-daemon || true

# Copier le code source et compiler le fat JAR
COPY src ./src
RUN gradle bootJar --no-daemon -x test && rm -f build/libs/*-plain.jar

# ==========================================
# STAGE 2 : Runtime Ultra-Léger (JRE 21)
# ==========================================
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

# Utilisateur non-root pour la sécurité en production
RUN addgroup -S spring && adduser -S spring -G spring

COPY --from=builder /app/build/libs/*.jar app.jar
RUN chown spring:spring app.jar

USER spring:spring

EXPOSE 7269

ENV JAVA_OPTS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -Djava.security.egd=file:/dev/./urandom"

ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar app.jar"]