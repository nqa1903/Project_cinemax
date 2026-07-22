package com.cinema.booking.controller;

import com.cinema.booking.entity.Booking;
import com.cinema.booking.entity.BookingTicket;
import com.cinema.booking.entity.Seat;
import com.cinema.booking.entity.Showtime;
import com.cinema.booking.repository.BookingRepository;
import com.cinema.booking.repository.SeatRepository;
import com.cinema.booking.repository.ShowtimeRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.stream.Collectors;

@CrossOrigin(origins = "*", maxAge = 3600)
@RestController
@RequestMapping("/api/public")
public class ShowtimeController {

    @Autowired
    private ShowtimeRepository showtimeRepository;

    @Autowired
    private SeatRepository seatRepository;

    @Autowired
    private BookingRepository bookingRepository;

    /**
     * GET /api/public/showtimes?movieId={id}
     * Returns all showtimes for a given movie.
     */
    @GetMapping("/showtimes")
    public ResponseEntity<List<ShowtimeDTO>> getShowtimesByMovie(@RequestParam(required = false) Long movieId) {
        List<Showtime> showtimes;
        if (movieId != null) {
            showtimes = showtimeRepository.findByMovieId(movieId);
        } else {
            showtimes = showtimeRepository.findAll();
        }
        List<ShowtimeDTO> dtos = showtimes.stream().map(ShowtimeDTO::from).collect(Collectors.toList());
        return ResponseEntity.ok(dtos);
    }

    /**
     * GET /api/public/showtimes/{id}/seats
     * Returns all seats for the showtime's room with occupancy status.
     */
    @GetMapping("/showtimes/{id}/seats")
    public ResponseEntity<List<SeatStatusDTO>> getSeatsByShowtime(@PathVariable Long id) {
        Showtime showtime = showtimeRepository.findById(id).orElse(null);
        if (showtime == null) {
            return ResponseEntity.notFound().build();
        }

        List<Seat> allSeats = seatRepository.findByRoomId(showtime.getRoom().getId());

        // Collect booked seat IDs for this showtime
        List<Booking> bookings = bookingRepository.findAll().stream()
                .filter(b -> b.getShowtime().getId().equals(id))
                .filter(b -> !"CANCELLED".equals(b.getStatus()))
                .collect(Collectors.toList());

        Set<Long> bookedSeatIds = bookings.stream()
                .filter(b -> b.getTickets() != null)
                .flatMap(b -> b.getTickets().stream())
                .map(bt -> bt.getSeat().getId())
                .collect(Collectors.toSet());

        List<SeatStatusDTO> result = allSeats.stream().map(seat -> {
            SeatStatusDTO dto = new SeatStatusDTO();
            dto.setId(seat.getId());
            dto.setRowLetter(seat.getRowLetter());
            dto.setSeatNumber(seat.getSeatNumber());
            dto.setType(seat.getType());
            dto.setOccupied(bookedSeatIds.contains(seat.getId()));
            return dto;
        }).collect(Collectors.toList());

        return ResponseEntity.ok(result);
    }

    // ─── Inner DTOs ────────────────────────────────────────────────────────────

    public static class ShowtimeDTO {
        private Long id;
        private Long movieId;
        private String movieTitle;
        private String startTime;
        private String endTime;
        private Double basePrice;
        private Long roomId;
        private String roomName;

        public static ShowtimeDTO from(Showtime s) {
            ShowtimeDTO dto = new ShowtimeDTO();
            dto.setId(s.getId());
            dto.setMovieId(s.getMovie().getId());
            dto.setMovieTitle(s.getMovie().getTitle());
            dto.setStartTime(s.getStartTime().toString());
            dto.setEndTime(s.getEndTime().toString());
            dto.setBasePrice(s.getBasePrice());
            dto.setRoomId(s.getRoom().getId());
            dto.setRoomName(s.getRoom().getName());
            return dto;
        }

        public Long getId() { return id; }
        public void setId(Long id) { this.id = id; }
        public Long getMovieId() { return movieId; }
        public void setMovieId(Long movieId) { this.movieId = movieId; }
        public String getMovieTitle() { return movieTitle; }
        public void setMovieTitle(String movieTitle) { this.movieTitle = movieTitle; }
        public String getStartTime() { return startTime; }
        public void setStartTime(String startTime) { this.startTime = startTime; }
        public String getEndTime() { return endTime; }
        public void setEndTime(String endTime) { this.endTime = endTime; }
        public Double getBasePrice() { return basePrice; }
        public void setBasePrice(Double basePrice) { this.basePrice = basePrice; }
        public Long getRoomId() { return roomId; }
        public void setRoomId(Long roomId) { this.roomId = roomId; }
        public String getRoomName() { return roomName; }
        public void setRoomName(String roomName) { this.roomName = roomName; }
    }

    public static class SeatStatusDTO {
        private Long id;
        private String rowLetter;
        private Integer seatNumber;
        private String type;
        private boolean occupied;

        public Long getId() { return id; }
        public void setId(Long id) { this.id = id; }
        public String getRowLetter() { return rowLetter; }
        public void setRowLetter(String rowLetter) { this.rowLetter = rowLetter; }
        public Integer getSeatNumber() { return seatNumber; }
        public void setSeatNumber(Integer seatNumber) { this.seatNumber = seatNumber; }
        public String getType() { return type; }
        public void setType(String type) { this.type = type; }
        public boolean isOccupied() { return occupied; }
        public void setOccupied(boolean occupied) { this.occupied = occupied; }
    }
}
