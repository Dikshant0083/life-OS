FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /app
COPY pom.xml .
COPY src ./src
# Maven Central often refuses shared build servers such as Render's (429 Too Many Requests), so use Google's mirror of it
RUN mkdir -p /root/.m2 && echo '<settings><mirrors><mirror><id>google</id><mirrorOf>central</mirrorOf><url>https://maven-central.storage-download.googleapis.com/maven2</url></mirror></mirrors></settings>' > /root/.m2/settings.xml
RUN apk add --no-cache maven && mvn -B -DskipTests package

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
# Must be the same at build and at run, or Java ignores the class cache made below
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=50 -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -XX:SharedArchiveFile=/app/app.jsa"
# A small free server starts very slowly. A practice start without a database saves the loaded classes for the real one.
RUN java -Djarmode=tools -jar app.jar extract --destination /app/run && rm app.jar \
 && JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=50 -XX:+UseSerialGC -XX:TieredStopAtLevel=1" \
    java -XX:ArchiveClassesAtExit=/app/app.jsa -Dspring.context.exit=onRefresh -Dspring.flyway.enabled=false \
    -Dspring.jpa.hibernate.ddl-auto=none -Dspring.jpa.properties.hibernate.boot.allow_jdbc_metadata_access=false \
    -Dspring.jpa.database-platform=org.hibernate.dialect.PostgreSQLDialect -jar run/app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-Djdk.httpclient.keepalive.timeout=600", "-jar", "run/app.jar"]
