package com.kyntus.coprod_backend.repository;

import com.kyntus.coprod_backend.entity.ImportBatch;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ImportBatchRepository extends JpaRepository<ImportBatch, Long> {

    Optional<ImportBatch> findTopByOrderByUploadedAtDesc();

    List<ImportBatch> findAllByOrderByUploadedAtDesc();

    /** Les imports historiques (kind null) sont des fichiers d'activité. */
    @Query("SELECT b FROM ImportBatch b WHERE COALESCE(b.kind, 'ACTIVITE') = :kind ORDER BY b.uploadedAt DESC, b.id DESC")
    List<ImportBatch> findAllByKind(@Param("kind") String kind);

    default Optional<ImportBatch> findLatestByKind(String kind) {
        return findAllByKind(kind).stream().findFirst();
    }
}