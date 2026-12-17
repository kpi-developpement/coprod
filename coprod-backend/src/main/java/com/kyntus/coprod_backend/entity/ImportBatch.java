package com.kyntus.coprod_backend.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "import_batches")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ImportBatch {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "file_name", nullable = false, length = 255)
    private String fileName;

    @Column(name = "total_rows", nullable = false)
    private Integer totalRows;

    @Column(name = "processing_time_ms", nullable = false)
    private Long processingTimeMs;

    @Column(name = "uploaded_at", nullable = false)
    private LocalDateTime uploadedAt;

    /** Nature du fichier : ACTIVITE (suivi CEM) ou STOCK_NON_CLOS. Null = ACTIVITE (imports historiques). */
    @Column(name = "kind", length = 30)
    private String kind;

    /** Date de l'export lue dans le nom de la feuille (ex : EXPORT_INTER_(03-12-2026_06h19)). */
    @Column(name = "export_date")
    private LocalDate exportDate;

    @PrePersist
    protected void onCreate() {
        if (this.uploadedAt == null) {
            this.uploadedAt = LocalDateTime.now();
        }
    }
}