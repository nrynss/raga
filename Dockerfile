# The native Blood server plus the built page and wasm.
# Built from prebuilt Linux x86-64 artefacts: bin/raga-server and web/raga.wasm.
FROM ubuntu:26.04

WORKDIR /app
COPY bin/raga-server /app/raga-server
COPY web/index.html web/page.js web/raga.wasm /app/web/

RUN chmod 0755 /app/raga-server && chmod -R a+rX /app/web
ENV PORT=8080
EXPOSE 8080
USER 65532:65532
ENTRYPOINT ["/app/raga-server"]
