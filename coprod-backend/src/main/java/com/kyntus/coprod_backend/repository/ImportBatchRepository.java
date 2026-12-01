package com.kyntus.coprod_backend.repository;

import com.kyntus.coprod_backend.entity.ImportBatch;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ImportBatchRepository extends JpaRepository<ImportBatch, Long> {

    Optional<ImportBatch> findTopByOrderByUploadedAtDesc();

    List<ImportBatch> findAllByOrderByUploadedAtDesc();
}